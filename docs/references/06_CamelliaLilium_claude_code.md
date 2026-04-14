# CamelliaLilium/claude-code 仓库分析

## 基本信息
- **链接**: https://github.com/CamelliaLilium/claude-code
- **性质**: Anthropic Claude Code CLI工具的泄露/提取TypeScript源码快照
- **创建时间**: 2026-03-31
- **规模**: ~1,900文件，512,000+行TypeScript代码
- **声明**: "Educational security research archive"，非Anthropic官方

## 与本项目的关系
**直接相关性：极低。** 该仓库不包含任何RAG、向量数据库、嵌入逻辑、文档检索、投毒检测相关代码。

## 可间接借鉴的架构模式

### 1. 工具/插件模块化架构
`Tool.ts` 定义了模块化、schema验证的工具系统，包含输入验证、权限检查和进度追踪。可启发检测模块的结构设计。

### 2. 权限与信任模型
`ToolPermissionContext` 的 always-allow/always-deny/always-ask 规则，可用于设计对检索文档的信任级别检查。

### 3. 安全审查命令
`/security-review` 命令使用置信度阈值（>80%才标记）和结构化严重性报告，可启发投毒检测的报告格式设计。

### 4. 多Agent协调
`AgentTool` 和 coordinator 模式支持子Agent并行分析，可用于多维度检测的并行执行。

## 结论
不作为核心参考，仅在架构设计时可少量借鉴其模块化思想。
