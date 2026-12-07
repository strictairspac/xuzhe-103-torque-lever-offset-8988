# 矩尺课堂·扳手延长柄校量

矩尺课堂用低负载刻度教具比较延长柄装配方式。学员登记扳手中心距和夹柄朝向，老师用同一目标力矩逐项复核。

## 业务模块

1. 教具布置
2. 夹柄记录
3. 刻度换算
4. 课堂实验单
5. 演算对照

核心数据包括 扳手教具、延长柄角度、力矩复核单。

## 浏览器计算

假定施力方向垂直于原扳手手柄，延长柄对力臂的贡献为长度乘夹角余弦。根据有效力臂与基准中心距之比换算读数与目标。有效力臂非正或过短时停止给出设定值。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 更正与版本留存（课堂中段更正流程）

夹柄安装角等记录更正后，历史演算不会被自动改写。在「课堂实验单」的版本链中，老师对每份未签发演算明确选择一种处置：

1. **按新数据重算，形成独立新版本**：沿用原方案控制参数，以更正后的记录重算，追加一个 `revision` 版本（共享 `lineageId`、版本号 +1、`parentId` 指回原版），并记录字段级差异（旧值 → 新值）。原版演算对象保持不变，版本链显示「原版 · 第 1 版 → 修订版 · 第 2 版」与「已被新版接替」关系。
2. **标记为过期，保留原版**：仅给原版本追加 `expired` 状态、过期时间与说明，原始装配参数、结果和演算时间全部保留；过期版本不能再签发。

确认取舍之前，编辑夹柄记录只更新记录目录，不触碰任何演算。

- 每份演算在生成时即冻结所选记录的完整装配参数（基准力臂、延长柄中心距、安装夹角）与方案参数；已签发凭证和导出 JSON 据此还原**当时装配参数、计算结果与签发时间**，不受后续更正或撤下记录影响。
- 每个版本最多签发一次（`handoffs` 按 `runId` 去重）；签发后版本与凭证冻结，不能再作更正处置。
- 旧版（v1）演算只保存「记录名 · id」文本引用：迁移时若记录仍在则回填当时快照并保留 `legacyInputs` 原文；若引用记录已撤下且无法找回旧参数，该版本自动标为**不可复核**，不补猜、不重算、不可签发，只能标记过期。
- 「课堂实验单」页用版本链、状态标签（原版 / 修订版 / 已签发 / 已过期 / 不可复核 / 已被新版接替）、冻结快照表和更正来源记录呈现完整关系；「演算对照」可逐字段对照两个版本的装配参数快照。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18887。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 以手柄规定的施力中心录入基准臂长。
2. 记录延长柄中心距与安装夹角。
3. 计算课堂目标力矩对应的设定刻度。
4. 切换低量程刻度盘，查看无法演示的配置。
5. 由老师复核后签发教具设置。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  五个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「夹柄记录」的录入字段与初始样例
    controls.ts              「刻度换算」的参数与对比方案
    analysis.ts              按角度求有效力臂与扭矩偏差，反推设定值
  pages/                     路由页面
    Overview.vue             「教具布置」的示例图与当前进度
    Records.vue              「夹柄记录」的维护、检索和分组筛选，更正后提示版本处置
    Workbench.vue            「刻度换算」的参数调整、选样与复核结果
    Handoff.vue              「课堂实验单」的版本链、更正取舍、历史、签发与凭证下载
    Compare.vue              「演算对照」对照两次演算的参数快照、指标、输入和发现
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
    VersionHistory.vue       按更正脉络分组呈现原版/修订版/过期/已签发关系
    RunSnapshot.vue          还原单版本冻结的方案参数、装配参数、签发与更正记录
    CorrectionPanel.vue      检测参数差异与不可复核引用，引导确认取舍
    CorrectionDialog.vue     重算生成新版本 / 标记过期的二选一确认弹窗
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、冻结输入、演算快照、版本脉络和身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算、版本处置与交接签发
    storage.ts               站点隔离存储、样例装载、v1 状态迁移与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    versioning.ts            版本状态、脉络分组、快照差异与签发资格判定
    exports.ts               创建和下载含冻结证书的交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
    version.css              版本链、快照表、差异与更正弹窗样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```
