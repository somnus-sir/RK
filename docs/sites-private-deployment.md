# Codex Sites 私有站点更新手册

以 `rk-m30-study` 为例，更新已有私有站点的顺序是：构建 → 推送源码 → 上传部署包 → 确认上线。发布时沿用原站点 ID 和私有访问范围。

## 1. 构建

在 Sites 项目根目录运行：

```bash
npm run build
test -f dist/server/index.js
```

确认构建包含本次要发布的改动。复习站点可以先在本地验证首页、路线页 `/roadmap` 和未登录时的跳转。

## 2. 提交并推送源码

1. 提交本次要发布的源码，用 `git rev-parse HEAD` 获取完整提交 SHA。
2. 用 `sites_create_source_repository_write_credential` 获取目标站点的短期 Git 写入凭据。
3. 将本次提交推送到该站点的 **Sites 源码仓库**的 `main`，并确认远端分支指向本次发布的完整 SHA。

发布用的源码仓库由 Sites 指定。短期凭据仅用于本次推送，避免将其写入仓库、部署包或日志。

## 3. 打包并部署

在项目根目录执行以下命令，保留包内的完整目录结构：

```bash
tar -czf /tmp/rk-m30-study-release.tar.gz .openai/hosting.json drizzle dist
tar -tzf /tmp/rk-m30-study-release.tar.gz
```

清单中应看到 `.openai/hosting.json`、`drizzle/` 和 **`dist/server/index.js`**。曾有一次只打包了 `dist/` 里的内容，导致包内入口成了 `server/index.js`，Sites 因而找不到 Worker。遇到同样报错时，从项目根目录重新打包，再检查清单。

调用 `sites_save_version_and_deploy_private`，传入原站点 ID、已经推送的完整提交 SHA，以及部署包的绝对路径。

## 4. 确认上线

1. 用 `sites_get_deployment_status` 查询本次部署，直到状态为 `succeeded`。
2. 用有权限的账号打开原站点，确认首页和 `/roadmap` 显示新版内容。
3. 通过线上应用读档，确认原有作答记录和待做套题仍可读取。

此前发布记录显示，提交 `18df0dc` 已部署成功，并在线验证了新版覆盖表和原有答题进度。

## 当前会话缺少发布工具时

本地可以完成构建和打包。推送 Sites 源码、上传部署包和确认上线需要切换到有以上 Sites 工具权限的会话。站点首页用于访问已发布版本。
