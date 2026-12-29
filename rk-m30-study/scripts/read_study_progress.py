#!/usr/bin/env python3
"""Read study progress using personal Cloud HTTP secrets."""
import argparse
import json
import os
import re
import subprocess
import sys
from urllib.parse import urlencode, urlsplit

DEFAULT_ORIGIN = "https://rk-m30-study.ratedpanda513.chatgpt.site"


def main():
    parser = argparse.ArgumentParser(description="查询复习进度或已交卷结果")
    parser.add_argument("--pack-id", help="例如 RK-M30-002，不填则查询总进度")
    args = parser.parse_args()
    if args.pack_id and not re.fullmatch(r"RK-M30-\d{3,}", args.pack_id):
        parser.error("练习编号应类似 RK-M30-002")
    origin = os.environ.get("STUDY_BASE_URL", DEFAULT_ORIGIN).rstrip("/")
    parsed = urlsplit(origin)
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username
            or parsed.password or parsed.port not in (None, 443)
            or parsed.path or parsed.query or parsed.fragment
            or not re.fullmatch(r"[A-Za-z0-9.-]+", parsed.hostname)):
        parser.error("STUDY_BASE_URL 须为不含路径和账号信息的 HTTPS 站点地址")
    token = os.environ.get("STUDY_READ_TOKEN", "")
    sites_token = os.environ.get("STUDY_SITES_TOKEN", "")
    # Cloud HTTP secrets may be proxy placeholders. Send them only via HTTPS.
    if not token or any(character.isspace() or character in '"\\' for character in token):
        parser.error("请在云环境的个人 HTTP secrets 中配置 STUDY_READ_TOKEN")
    if not sites_token or any(ord(character) < 32 or ord(character) > 126
                              or character in '"\\' for character in sites_token):
        parser.error("请在云环境的个人 HTTP secrets 中配置 STUDY_SITES_TOKEN，值为完整服务认证头值")
    url = origin + "/api/cloud/progress"
    if args.pack_id:
        url += "?" + urlencode({"pack_id": args.pack_id})
    config = (
        'url = "' + url + '"\n'
        'header = "Authorization: Bearer ' + token + '"\n'
        'header = "OAI-Sites-Authorization: ' + sites_token + '"\n'
        'header = "Accept: application/json"\n'
        'silent\nshow-error\nmax-time = 20\n'
        'write-out = "\\n%{http_code}"\n'
    )
    # stdin keeps the credential out of command arguments. curl does not follow redirects.
    try:
        completed = subprocess.run(
            ["curl", "--disable", "--config", "-"], input=config, text=True,
            capture_output=True, check=False,
        )
    except OSError:
        print("无法运行 curl。", file=sys.stderr)
        return 1
    if completed.returncode:
        print("未能连接复习站点，请检查域名放行和云环境网络状态。", file=sys.stderr)
        return 1
    body, _, status = completed.stdout.rpartition("\n")
    if status != "200":
        messages = {
            "401": "认证失败，请分别检查 Sites 服务凭据和应用只读凭据，含到期或撤销状态。",
            "403": "访问被拒绝。请核对云环境域名规则及 Sites 网关认证要求。",
            "404": "接口或练习记录不存在，或该套题尚未交卷。请核对部署版本和练习编号。",
            "503": "读档暂不可用，请确认数据库迁移已执行。",
        }
        print(messages.get(status, "读档失败，HTTP " + status), file=sys.stderr)
        return 1
    try:
        value = json.loads(body)
    except ValueError:
        print("响应不是进度 JSON，请检查是否被网关重定向到登录页。", file=sys.stderr)
        return 1
    if not isinstance(value, dict) or not ({"history", "pack"} & value.keys()):
        print("响应缺少复习记录字段。", file=sys.stderr)
        return 1
    print(json.dumps(value, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
