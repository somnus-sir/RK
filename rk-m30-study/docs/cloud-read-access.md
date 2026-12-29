# 云会话只读进度接口

本次实现增加了绑定登录账号的独立凭据，供 Cloud 查询复习总进度及已交卷的答案、解析和评分。凭据有效期 30 天，每个账号保留一份，重新生成会替换旧凭据，撤销后后续请求失效。数据库只保存摘要、账号和到期时间。凭据通过 HTTPS Authorization 请求头传输。

## 部署与平台前提

先构建，再按 Sites 私有部署流程推送源码、上传部署包、检查部署成功。包内保留以下路径。

- `dist/server/index.js`
- `.openai/hosting.json`
- `drizzle/0000_study.sql`
- `drizzle/0001_read_credentials.sql`
- `drizzle/meta/_journal.json`

部署时须执行新增的 D1 迁移。随后确认登录页 `/cloud-access` 和凭据管理 API 可用。

云端查询同时发送两项认证。

- `OAI-Sites-Authorization` 使用 `STUDY_SITES_TOKEN` 的完整头值，按已有成功请求的格式原样发送，供 Sites 网关验证。
- `Authorization: Bearer …` 使用 `STUDY_READ_TOKEN`，供复习应用验证账号绑定的只读权限。

服务认证头名称来自既有成功请求的验证记录。本脚本不添加服务凭据的前缀，完整格式应与该成功请求一致。以同时携带两项认证、无浏览器 Cookie 的请求成功作为端到端验收条件。

## 配置个人凭据

1. 用拥有答卷的 ChatGPT 账号登录复习站点，打开 `/cloud-access`。
2. 点击「生成或替换凭据」，在当前页面查看本次凭据。
3. 在 Cloud 环境的个人 HTTP secrets 中配置 `STUDY_READ_TOKEN`，Allowed domains 填 `rk-m30-study.ratedpanda513.chatgpt.site`。若平台提供个人 vault 导入入口，可通过该入口安全录入。
4. 在个人 HTTP secrets 中配置 `STUDY_SITES_TOKEN`，值为已有成功请求所用的完整服务认证头值，Allowed domains 同样填上述站点域名。
5. 在环境网络规则中允许该完整域名，并将两项凭据应用到当前云环境。
6. 清除授权页面中的凭据显示。需要停止授权时回到同一页面撤销。

凭据只能查询签发账号的数据。其他账号的授权页面无法管理这份凭据。查询端忽略调用者传入的用户 ID，以凭据绑定的账号为准。各账号的答卷保持隔离。

## 查询

从项目根目录执行以下命令，脚本从环境读取凭据，经标准输入交给 curl，请求不跟随重定向。

```bash
python3 scripts/read_study_progress.py
python3 scripts/read_study_progress.py --pack-id RK-M30-002
python3 scripts/read_study_progress.py --pack-id RK-M30-003
```

默认站点为当前复习站点。迁移站点时可用非秘密环境变量 `STUDY_BASE_URL` 指定新的 HTTPS 源站，同时调整 HTTP secret 的允许域名。

`GET /api/cloud/progress` 返回与 MCP 读档共用的总进度。附加 `pack_id` 时只返回已交卷练习的结果，待做卷或无效编号返回 404。缺失、错误、过期和已撤销凭据均返回 401。该接口的其他请求方法返回 405。现有作答与出题接口仍使用 ChatGPT 登录认证。

## 本地检查

```bash
npm run build
node --test tests/cloud-read.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

测试使用内存数据库和临时凭据，覆盖账号隔离、到期、替换、撤销、请求来源验证、答卷查询及拒绝写操作。本地测试不能证明上游 Sites 网关已接受新的认证方式。

## 状态判断

- 已保存环境草稿只表示配置要求已持久化。
- 部署成功、迁移完成、凭据已安全配置后，还需从 Cloud 实际查询 002 或 003 并核对账号与成绩。脚本或配置草稿更新不会自动录入凭据值。
- 连接返回 403 时，区分代理的域名拦截和 Sites 网关拒绝。
- 返回 302 或登录页面时，检查上游网关认证。
- 返回 401 时，分别检查服务凭据与应用只读凭据是否配置、到期或被替换。网关的 401 与应用的 401 都会使读档失败。
- 返回 503 时，检查新增迁移和数据库可用性。
