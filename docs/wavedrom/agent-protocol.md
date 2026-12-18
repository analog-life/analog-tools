# WaveDrom 本机 Agent 协议

- 协议版本：`1.1`
- 连接器版本：`1.1.0`
- 连接器文件：`agent/connector.mjs`
- 连接器 SHA-256：`69f7e759faf91f4363e0d463b5af58af61c1e9ed1f93bf0a73322534cc2b4bad`
- 默认端口：`43766`
- 本机 Agent 端点：`http://127.0.0.1:43766/agent`

本文档定义 WaveDrom 工具页与同机 Agent 之间的连接协议。浏览器继续持有
WaveJSON、渲染结果和图片；站点服务器不参与连接，也没有云端服务。
连接器只监听 `127.0.0.1`，只在本机转发页面和 Agent 之间的固定动作。

## 开始连接

1. 用户打开 WaveDrom 页面，在工具栏选择 **Agent 连接**，再选择
   **开始连接**。页面此时才生成本标签页的通道、密钥和一次性配对码，
   并开始轮询连接器。页面加载时不会探测本机端口。
2. 用户或有同机终端权限的 Agent 显式启动连接器：

   ```powershell
   node tools/wavedrom/agent/connector.mjs --port 43766
   ```

   在仓库中可直接运行 `node app/wavedrom/agent/connector.mjs`。
   部署站点提供静态文件 `agent/connector.mjs`。页面提示词给出连接器地址、
   文件名和固定 SHA-256；下载后应先核对哈希，不一致时不要运行。
3. 用户点击 **复制接入提示词**，将提示词交给本机 Agent。提示词说明本次
   会话可以读取和替换当前标签页的 WaveJSON，并获取该标签页生成的
   SVG/PNG 图片；配对前页面连接面板也会显示同样的能力声明。提示词本身
   不包含当前编辑器源码、SVG 或 PNG 数据。
4. Agent 发送 `pair`，取得会话令牌，再使用 `status`、`ping`、`getSource`、
   `setSource`、`getImage`、`getImageChunk` 或 `disconnect`。
   配对码 15 分钟内有效且只能使用一次；会话令牌最长有效 2 小时。令牌和
   配对码只保存在当前标签页的运行内存与用户复制的提示词中，不写入
   `localStorage`、`sessionStorage` 或站点服务器。

连接器默认允许的页面来源为：

- `https://www.analog-life.com`
- `https://analog-life.com`
- `http://127.0.0.1:7100`
- `http://localhost:7100`

使用 `--origin <scheme://host[:port]>` 可显式替换默认来源列表；可重复传入多个。
不会返回通配 CORS。页面来源、通道和密钥不匹配时拒绝请求。

如果默认端口被占用，连接器不会自动换端口，会退出并提示冲突。用户可改用：

```powershell
node connector.mjs --port 43767
```

然后在 WaveDrom 页面地址附加 `?agentPort=43767`。页面会使用指定端口生成
连接器和 Agent 地址，提示词和界面说明同步变化。端口范围为 1–65535。

## 版本与兼容规则

- 当前协议版本为 `1.1`。连接器同时接受 `1.0`，但 `1.0` 只兼容原有
  `pair`、`status`、`ping`、`disconnect` 四个动作。
- `getSource`、`setSource`、`getImage`、`getImageChunk` 要求
  `apiVersion: "1.1"`。以 `1.0` 调用这些动作会在连接器转发前得到
  `UNSUPPORTED_VERSION`。
- `status` 继续只返回连接元数据。响应中的 `protocolVersion` 与本次请求的
  `apiVersion` 一致，`connectorVersion` 为 `"1.1.0"`。
- 新动作是向后兼容的增量扩展：旧客户端不调用它们即可继续使用原有动作。
- 连接器文件为 `connector.mjs`；`--help`、页面提示词、本文档和实际实现
  使用同一版本号和文件名。

## 通道与凭证

- 通道标识：32 位小写十六进制字符串。
- 密钥：32 位小写十六进制字符串，只由浏览器保存。
- 配对码：`<通道>.<一次性密钥>`，与令牌使用同一格式。
- 会话令牌：`<通道>.<新的签发密钥>`。
- 浏览器为每个标签页分别生成通道和密钥；新标签页不会继承旧标签页授权。
- 刷新页面、点击 **断开**、Agent 发送 `disconnect` 或连接器重启后，旧凭证
  不能继续建立会话。连接器重启时浏览器会收到新的 `connectorId` 并清除
  本地会话，需要用户重新开始连接。
- 配对码或会话过期后，页面停止轮询并发送关闭通道请求；连接器删除通道和
  待处理请求。之后的请求得到 `PAGE_OFFLINE`。如果请求恰好在过期边界被
  处理，浏览器可能返回 `PAIRING_EXPIRED` 或 `SESSION_EXPIRED`，随后同样
  释放通道。
- 浏览器轮询连接器时使用自己的通道和密钥；Agent 从不接触浏览器存储。

## 本机 Agent 请求

只接受 `Content-Type: application/json` 的 `POST` 请求，目标为
`http://127.0.0.1:43766/agent`。请求不得带浏览器 `Origin` 或
`Sec-Fetch-Site`，并须使用精确的 `Host: 127.0.0.1:43766`。

### 请求字段

| 字段 | 类型 | 适用动作 | 说明 |
|---|---|---|---|
| `apiVersion` | string | 全部 | `"1.0"` 或 `"1.1"`；新动作只接受 `"1.1"` |
| `requestId` | string | 全部 | 1–128 个可打印 ASCII 字符；响应原样回执。`setSource` 中也是唯一写入请求 ID |
| `method` | string | 全部 | 白名单动作 |
| `code` | string | `pair` | 一次性配对码 |
| `token` | string | 除 `pair` 外的动作 | 会话令牌 |
| `expectedRevision` | integer | `setSource` | 非负源码修订号，来自 `getSource` |
| `source` | string | `setSource` | 完整 WaveJSON 文本 |
| `resultId` | string | `getImage`、`getImageChunk` | 当前可用渲染结果标识 |
| `format` | string | `getImage` | `svg` 或 `png` |
| `transferId` | string | `getImageChunk` | 分片传输标识 |
| `index` | integer | `getImageChunk` | 从 0 开始的分片序号 |

连接器只转发白名单字段；额外字段不会进入浏览器。所有带凭证的动作都要求
凭证格式正确，且浏览器侧仍需再次校验令牌、通道和会话状态。

### 响应结构

成功或进入浏览器后的业务错误均使用 HTTP 200 和统一信封：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-ping-1",
  "ok": true,
  "pong": true
}
```

业务失败：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-1",
  "ok": false,
  "code": "RESULT_STALE",
  "message": "The image is no longer current."
}
```

连接器自身在请求到达浏览器前拒绝请求时，使用下文错误表中的 HTTP 状态码；
响应同样包含 `apiVersion`，并在已知时包含 `requestId`。浏览器业务错误保持
HTTP 200，由 `ok` 和 `code` 表示。

## 原有动作

### `pair`

请求：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-pair-1",
  "method": "pair",
  "code": "0123456789abcdef0123456789abcdef.0123456789abcdef0123456789abcdef"
}
```

成功：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-pair-1",
  "ok": true,
  "token": "0123456789abcdef0123456789abcdef.fedcba9876543210fedcba9876543210",
  "expiresAt": 1760000000000
}
```

配对成功后配对码立即失效；再次使用该配对码不会创建会话。配对码只应在
15 分钟内使用一次。已连接时再次发送 `pair` 返回 `ALREADY_CONNECTED`。

### `status`

请求使用 `apiVersion`、`requestId`、`method: "status"` 和 `token`。成功响应
只返回连接和版本等必要信息，不返回令牌、WaveJSON 或图片：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-status-1",
  "ok": true,
  "connected": true,
  "protocolVersion": "1.1",
  "connectorVersion": "1.1.0",
  "sessionExpiresAt": 1760000000000
}
```

`1.0` 请求的 `protocolVersion` 为 `"1.0"`，其余结构保持不变。

### `ping`

请求使用 `apiVersion`、`requestId`、`method: "ping"` 和 `token`。成功响应：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-ping-1",
  "ok": true,
  "pong": true
}
```

响应中的 `requestId` 必须与请求相同，用于确认请求到达当前标签页的当前会话。

### `disconnect`

请求使用 `apiVersion`、`requestId`、`method: "disconnect"` 和 `token`。成功响应：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-disconnect-1",
  "ok": true,
  "disconnected": true
}
```

Agent 收到成功回执后，该令牌立即失效，浏览器通道关闭，界面显示 **已断开**。
用户点击 **断开** 时不要求 Agent 先发请求；通道和令牌同样立即失效。

## 源码读取与写入

### `getSource`

请求：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-source-1",
  "method": "getSource",
  "token": "<会话令牌>"
}
```

成功响应：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-source-1",
  "ok": true,
  "source": "{ \"signal\": [ { \"name\": \"clk\", \"wave\": \"p......\" } ] }",
  "revision": 7,
  "renderState": "ready",
  "resultId": "rd-7p44c2rc-3"
}
```

- `source` 是当前编辑器中的原始文本，不截断、不美化。
- `revision` 是非负整数源码修订号。用户手工输入、切换内置示例、Agent 成功
  写入，只要实际文本发生变化，修订号就推进；主题、语言、分栏变化不推进。
- `renderState` 是 `ready`、`pending`、`empty` 或 `error` 之一；正在等待防抖
  渲染时为 `pending`。
- 当前没有可用渲染结果时 `resultId` 为 `null`。空白草稿、无效 JSON、渲染器
  拒绝的草稿和渲染中的状态都可以通过 `getSource` 读取，不会被旧的成功结果
  替换。
- 源码原文上限为 48 KiB UTF-8，JSON 编码后的传输表示上限为 56 KiB；超过时
  返回 `SOURCE_TOO_LARGE`，不截断内容。

### `setSource`

请求：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-write-1",
  "method": "setSource",
  "token": "<会话令牌>",
  "expectedRevision": 7,
  "source": "{ \"signal\": [ { \"name\": \"clk\", \"wave\": \"p......\" } ] }"
}
```

成功响应：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-write-1",
  "ok": true,
  "revision": 8,
  "resultId": "rd-7p44c2rc-4",
  "renderState": "ready",
  "changed": true
}
```

规则：

1. `expectedRevision` 必须等于当前修订号。用户手工编辑、切换示例或之前的
   Agent 成功写入已经推进修订号时，使用旧修订号的写入返回
   `REVISION_CONFLICT`，不修改编辑器、预览或自动保存值。
2. 浏览器先在隐藏渲染容器中校验候选源码，只有能生成有效结果时才提交。
   无效 JSON、非对象根、渲染器拒绝、无图形结果和空源码分别返回
   `SOURCE_INVALID`（带 `reason`）或 `SOURCE_EMPTY`，不会触碰当前草稿。
3. 超过源码上限返回 `SOURCE_TOO_LARGE`，同样不修改草稿。
4. 成功时才一次性提交编辑器文本、预览结果和自动保存。成功响应中的
   `revision` 是提交后的修订号，`resultId` 是新渲染结果标识。
5. 写入是原子的，并在提交前重新检查会话。写入处理中会话失效、用户断开、
   页面被关闭或修订号被用户修改时，尚未提交的内容作废；不会留下部分文本
   或半更新状态。若会话在等待提交时过期，返回 `SESSION_EXPIRED`；通道已经
   释放时通常得到 `PAGE_OFFLINE`。
6. `requestId` 同时作为唯一写入请求 ID。相同 `requestId`、相同
   `expectedRevision` 和相同 `source` 的重试会返回原成功回执并带
   `replayed: true` 与 `currentRevision`，不会再次应用，也不会覆盖用户之后
   的编辑。相同 `requestId` 配不同内容返回 `REQUEST_ID_REUSED`。
7. 结果不确定时，Agent 应先再次调用 `getSource` 读取当前修订号和状态，不能
   仅凭网络超时判断写入失败。

## 图片读取

### `getImage`

请求：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-1",
  "method": "getImage",
  "token": "<会话令牌>",
  "resultId": "rd-7p44c2rc-4",
  "format": "png"
}
```

成功响应（小文件直接返回 base64）：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-1",
  "ok": true,
  "resultId": "rd-7p44c2rc-4",
  "format": "png",
  "mime": "image/png",
  "width": 832,
  "height": 154,
  "byteLength": 17446,
  "encoding": "base64",
  "chunked": false,
  "data": "<base64>"
}
```

大于 32 KiB 的文件不内联，返回元数据和分片传输标识：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-2",
  "ok": true,
  "resultId": "rd-7p44c2rc-4",
  "format": "svg",
  "mime": "image/svg+xml",
  "width": 416,
  "height": 107,
  "byteLength": 94135,
  "encoding": "base64",
  "chunked": true,
  "transferId": "0123456789abcdef0123456789abcdef",
  "chunkSize": 32768,
  "chunkCount": 3
}
```

- `resultId` 必须等于当前可用渲染结果标识。源码、波形主题或站点明暗变化会
  重新渲染并产生新标识；分栏调整不重新渲染，原标识继续可用。
- 当前源码为空、无效或正在渲染时，分别返回 `SOURCE_EMPTY`、
  `SOURCE_INVALID`、`RENDERING`；不能拿上一张成功图片顶替。
- 当前已有新结果但请求的 `resultId` 不是当前结果时返回 `RESULT_STALE`。
  PNG 解码期间源码、主题或明暗变化，也返回 `RESULT_STALE`，不交付旧图片。
- PNG 由同一 SVG 快照按两倍尺寸编码，背景与当前站点画布一致；手动导出 PNG
  和 Agent 读取使用同一快照与同一编码逻辑。
- SVG 为 `image/svg+xml`，PNG 为 `image/png`。`width`、`height` 和
  `byteLength` 是原始图片尺寸与字节数；`encoding` 固定为 `base64`。
- 图片读取不触发浏览器下载、不重建编辑器、不修改当前 WaveJSON。
- 单个图片上限为 8 MiB；超过返回 `IMAGE_TOO_LARGE`。浏览器内存中最多保留
  4 个分片传输，每个传输自创建起 60 秒有效。

### `getImageChunk`

请求：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-chunk-0",
  "method": "getImageChunk",
  "token": "<会话令牌>",
  "transferId": "0123456789abcdef0123456789abcdef",
  "resultId": "rd-7p44c2rc-4",
  "index": 0
}
```

成功响应：

```json
{
  "apiVersion": "1.1",
  "requestId": "agent-image-chunk-0",
  "ok": true,
  "transferId": "0123456789abcdef0123456789abcdef",
  "resultId": "rd-7p44c2rc-4",
  "format": "svg",
  "mime": "image/svg+xml",
  "index": 0,
  "offset": 0,
  "byteLength": 94135,
  "chunkSize": 32768,
  "chunkCount": 3,
  "data": "<base64>"
}
```

- `index` 从 0 开始；越界返回 `INVALID_CHUNK`。
- 传输不存在返回 `TRANSFER_NOT_FOUND`，超过 60 秒返回 `TRANSFER_EXPIRED`。
- 分片期间源码、主题或明暗变化导致当前结果标识不再匹配时返回
  `RESULT_STALE`，已替换或过期的传输不会被继续交付。
- 分片返回的 base64 负载连同 JSON 元数据保持在 64 KiB 页面回执上限以内。
  每个分片 32 KiB 原始字节，约 44 KiB base64；Agent 按 `index` 重组后应以
  `byteLength` 和内容哈希校验完整性。

## 错误码

### 浏览器业务错误（HTTP 200，`ok: false`）

| `code` | 情形 |
|---|---|
| `ALREADY_CONNECTED` | 已有会话时再次 `pair` |
| `PAIRING_INVALID` | 配对码不匹配或已使用 |
| `PAIRING_EXPIRED` | 配对码过期；随后页面释放通道 |
| `UNAUTHORIZED` | 令牌缺失、格式正确但密钥不匹配，或通道已失效 |
| `SESSION_EXPIRED` | 会话过期；随后页面释放通道 |
| `SOURCE_EMPTY` | 当前草稿为空，或 `setSource` 提交空文本 |
| `SOURCE_INVALID` | 无效 JSON、非对象根、无图形结果或渲染器拒绝；`reason` 可为 `errJson`、`errRoot`、`errNoGraph`、`errRender` |
| `SOURCE_TOO_LARGE` | 源码超过 48 KiB 或 JSON 编码后超过 56 KiB |
| `REVISION_CONFLICT` | `expectedRevision` 与当前修订号不一致 |
| `REQUEST_ID_REUSED` | 同一 `requestId` 被用于不同写入内容 |
| `RENDERING` | 当前渲染尚未完成，尚无可交付图片 |
| `RESULT_STALE` | 请求的渲染结果标识已不是当前结果，或读取期间结果被替换/过期 |
| `UNSUPPORTED_FORMAT` | 到达浏览器的 `format` 不是 `svg` 或 `png`（连接器通常已先以 `BAD_REQUEST` 拒绝） |
| `IMAGE_TOO_LARGE` | 图片超过 8 MiB |
| `IMAGE_ENCODE_FAILED` | PNG 解码、画布或编码失败 |
| `TRANSFER_NOT_FOUND` | 分片传输不存在或已释放 |
| `TRANSFER_EXPIRED` | 分片传输超过 60 秒有效期 |
| `INVALID_CHUNK` | 分片序号越界 |
| `HOST_UNAVAILABLE` | 编辑器宿主未就绪或不可用 |
| `BAD_REQUEST` | 浏览器侧字段类型/取值非法 |

### 连接器请求错误（HTTP 非 200）

| HTTP | `code` | 情形 |
|---|---|---|
| 400 | `BAD_REQUEST` | 非法 JSON、非对象请求体、字段类型等非法 |
| 400 | `BAD_REQUEST_ID` | `requestId` 缺失或格式非法 |
| 400 | `UNSUPPORTED_VERSION` | `apiVersion` 不支持，或新动作使用了 `1.0` |
| 400 | `UNKNOWN_METHOD` | 动作不在白名单 |
| 400 | `MISSING_CREDENTIAL` | 缺少 `code` 或 `token` |
| 400 | `BAD_CREDENTIAL` | 凭证格式非法 |
| 403 | `FORBIDDEN` | 页面来源、Host、通道、密钥或浏览器请求来源不匹配 |
| 405 | `METHOD_NOT_ALLOWED` | 非 `POST` |
| 409 | `REQUEST_IN_PROGRESS` | 该通道已有待处理请求 |
| 413 | `TOO_LARGE` | Agent 请求体超过 128 KiB，或页面回执体超过 64 KiB |
| 415 | `JSON_REQUIRED` | 请求 `Content-Type` 不符 |
| 429 | `CHANNEL_LIMIT` | 通道数量超过上限 |
| 499 | `CANCELLED` | Agent 在页面回执前关闭连接 |
| 502 | `BAD_RESPONSE` | 页面回复标识或 `requestId` 不匹配，或不是对象 |
| 503 | `CONNECTOR_STOPPED` | 连接器停止，原待处理请求被结束 |
| 503 | `PAGE_OFFLINE` | 通道不存在、页面已停止轮询或已释放通道 |
| 504 | `REQUEST_TIMEOUT` | 页面在等待时间内没有回执 |

连接器停止（包括被强制终止）时，尚未完成的 Agent 请求可能表现为连接被重置
（ECONNRESET）；连接器未运行时表现为连接被拒绝（ECONNREFUSED）。Agent 应把
这两种情况记录为连接失败，并在恢复连接器后重新读取状态，不能把超时或连接
重置当作写入失败或成功的唯一依据。

## 上限与资源

| 项目 | 上限 |
|---|---|
| 连接器监听地址 | 仅 `127.0.0.1` |
| Agent 请求体 | 128 KiB |
| 页面轮询/回执体 | 64 KiB |
| 浏览器通道 | 最多 32 个 |
| 每通道待处理请求 | 最多 1 个 |
| 页面离线判定 | 5 秒未轮询 |
| Agent 等待页面回执 | 10 秒 |
| 空通道清理 | 60 秒 |
| 配对码有效期 | 15 分钟，一次性 |
| 会话令牌有效期 | 2 小时 |
| 源码原文 / JSON 编码传输 | 48 KiB / 56 KiB |
| 图片内联阈值 | 32 KiB |
| 图片分片 | 32 KiB 原始字节/片 |
| 单个图片 | 8 MiB |
| 并发图片分片传输 | 4 个 |
| 分片传输有效期 | 60 秒 |
| 写入确认缓存 | 最近 64 个请求 ID |

连接器只在内存中保存通道来源、密钥、最后轮询时间和至多一个待处理请求，
以及内部转发标识；不会写磁盘、浏览器存储、WaveJSON 或图片副本。日志只记录
监听地址和允许来源，不记录配对码、令牌、请求正文或响应正文。浏览器只在
本标签页内存及会话所需的临时图片分片中保存源码和图片；会话结束后清理。

## 浏览器连接器内部接口

浏览器通过以下本机端点与连接器通信；Agent 只使用 `/agent`。

### `POST /page`

页面发送自己的 `channel`、`key`，并可携带对上一次请求的回执。连接器为每次
实际转发生成独立的内部 `forwardId`，页面请求对象中的 `id` 是该内部标识，
`body` 是经过白名单过滤的 Agent 请求：

```json
{
  "channel": "<32 位通道>",
  "key": "<32 位密钥>"
}
```

响应（有请求时）：

```json
{
  "request": {
    "id": "8c5f5d3e-5f8e-4b5a-9e7c-8d3e8e0e6a11",
    "body": {
      "apiVersion": "1.1",
      "method": "ping",
      "requestId": "agent-ping-1",
      "token": "<会话令牌>"
    }
  },
  "connectorId": "<连接器进程 UUID>",
  "connectorVersion": "1.1.0"
}
```

页面回执必须带上内部 `id`，连接器用 `reply.id` 匹配当前待处理尝试，并验证
`reply.result.requestId` 与当前 Agent `requestId` 一致：

```json
{
  "reply": {
    "id": "8c5f5d3e-5f8e-4b5a-9e7c-8d3e8e0e6a11",
    "requestId": "agent-ping-1",
    "result": {
      "apiVersion": "1.1",
      "requestId": "agent-ping-1",
      "ok": true,
      "pong": true
    }
  }
}
```

超时后 Agent 使用同一个 `requestId` 重试时，连接器为新一次实际转发生成新的
`forwardId`。随后到达的旧回执因 `reply.id` 不匹配而被忽略，不会完成新请求。
没有待处理请求时 `request` 为 `null`。`close: true` 会关闭通道。

### `POST /page-close`

用于浏览器在 `pagehide`、请求会话过期或配对码过期时尽快关闭通道。请求体与
`/page` 相同，可使用 `application/json` 或 `text/plain`。该端点只接受允许
的页面来源及匹配的通道密钥，不会转发给 Agent。

### 页面回执规则

浏览器必须按收到的内部 `id` 回执，不能按 Agent `requestId` 回执。连接器把
页面回执的 HTTP 200 结果直接转交给 Agent；浏览器业务错误也放在 `ok: false`
的结果信封中，而不是改变连接器的 HTTP 状态码。连接器不会因为旧回执而改变
当前待处理请求，也不会把旧回执的正文交付给新 Agent 请求。

## 安全边界

- 连接器只监听 `127.0.0.1`，不使用站点服务器或外部 CDN/API。
- `/agent` 拒绝浏览器 `Origin` 和 `Sec-Fetch-Site`，只供同机命令行进程使用。
  `/page` 只接受显式配置的页面来源并逐来源返回 CORS，不使用 `*`。
- Host 必须精确匹配 `127.0.0.1:<端口>`，防止 DNS 重绑定。
- 浏览器首次加载不探测本机端口；只有用户主动开始连接后才访问连接器。
- 提示词不包含当前 WaveJSON、SVG、PNG 或图片数据。配对码和会话令牌不写入
  `localStorage`、`sessionStorage` 或站点服务器。
- 浏览器可读取和整体替换当前标签页的 WaveJSON，并获取当前渲染图片；这些能力
  在配对前通过连接面板和提示词明确告知用户。
- 不支持任意脚本执行、通用 HTTP 代理、文件读写、跨标签页访问、浏览器存储
  访问或模型调用。不支持的动作、非法来源、缺失或错误凭证、超限请求、离线
  页面和超时均以明确错误结束。

## HTTPS 页面访问本机连接器

从 HTTPS 页面访问 `http://127.0.0.1` 时，Chrome 可能要求本地网络访问权限。
连接器为允许的来源返回 `Access-Control-Allow-Private-Network: true` 并做
逐来源 CORS；页面在权限被拒绝时显示连接失败，编辑器仍可使用，之后允许权限
并重新连接即可重新配对。

发布验证在 Chrome 159 上使用本地 HTTPS 来源测试了允许和拒绝路径：以
`--ip-address-space-overrides=127.0.0.1:<测试端口>=public` 模拟公开站点地址
空间，拒绝时页面显示错误且编辑器可用，允许时完成配对。测试使用受控自签名
证书并在测试上下文中忽略证书错误；正式站点部署后，仍应使用真实 HTTPS 来源
对 `127.0.0.1` 的 LNA 权限进行线上复测。
