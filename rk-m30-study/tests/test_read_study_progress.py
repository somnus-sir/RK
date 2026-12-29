import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch


script = Path(__file__).resolve().parents[1] / "scripts" / "read_study_progress.py"
spec = importlib.util.spec_from_file_location("study_reader", script)
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


class ReaderTests(unittest.TestCase):
    def run_reader(self, credentials, response, arguments=None):
        output = io.StringIO()
        errors = io.StringIO()
        with (
            patch.dict(os.environ, credentials, clear=True),
            patch.object(sys, "argv", ["reader"] + (arguments or [])),
            patch.object(subprocess, "run", return_value=response) as curl,
            contextlib.redirect_stdout(output),
            contextlib.redirect_stderr(errors),
        ):
            result = reader.main()
        return result, output.getvalue(), errors.getvalue(), curl

    def test_both_headers_are_sent_via_stdin(self):
        credentials = {
            "STUDY_READ_TOKEN": "test-read-placeholder",
            "STUDY_SITES_TOKEN": "Bearer test-service-placeholder",
        }
        response = subprocess.CompletedProcess(
            [], 0, json.dumps({"pack": {"id": "RK-M30-002"}}) + "\n200"
        )
        result, output, errors, curl = self.run_reader(credentials, response, ["--pack-id", "RK-M30-002"])
        self.assertEqual(result, 0)
        self.assertEqual(json.loads(output)["pack"]["id"], "RK-M30-002")
        self.assertEqual(errors, "")
        args, kwargs = curl.call_args
        self.assertEqual(args[0], ["curl", "--disable", "--config", "-"])
        self.assertIn("Authorization: Bearer test-read-placeholder", kwargs["input"])
        self.assertIn("OAI-Sites-Authorization: Bearer test-service-placeholder", kwargs["input"])
        self.assertIn("pack_id=RK-M30-002", kwargs["input"])
        for secret in credentials.values():
            self.assertNotIn(secret, repr(args))
            self.assertNotIn(secret, output + errors)

    def test_missing_or_injected_credentials_stop_before_network(self):
        cases = [
            {"STUDY_READ_TOKEN": "test-read"},
            {"STUDY_SITES_TOKEN": "test-service"},
            {"STUDY_READ_TOKEN": "test-read", "STUDY_SITES_TOKEN": "test\r\nInjected: value"},
            {"STUDY_READ_TOKEN": "test-read", "STUDY_SITES_TOKEN": 'test"header'},
        ]
        for credentials in cases:
            with self.subTest(names=list(credentials)):
                with (
                    patch.dict(os.environ, credentials, clear=True),
                    patch.object(sys, "argv", ["reader"]),
                    patch.object(subprocess, "run") as curl,
                    contextlib.redirect_stderr(io.StringIO()),
                ):
                    with self.assertRaises(SystemExit):
                        reader.main()
                    curl.assert_not_called()

    def test_unauthorized_response_reports_both_authentication_layers(self):
        response = subprocess.CompletedProcess([], 0, "private error detail\n401")
        result, output, errors, _ = self.run_reader(
            {"STUDY_READ_TOKEN": "test-read", "STUDY_SITES_TOKEN": "test-service"},
            response,
        )
        self.assertEqual(result, 1)
        self.assertEqual(output, "")
        self.assertIn("Sites", errors)
        self.assertIn("只读凭据", errors)
        self.assertNotIn("private error detail", errors)


if __name__ == "__main__":
    unittest.main()
