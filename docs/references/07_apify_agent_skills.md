# apify/agent-skills 仓库分析

## 基本信息
- **链接**: https://github.com/apify/agent-skills
- **Stars**: ~1.8k | **许可**: Apache-2.0
- **语言**: JavaScript 81.2%, Python 18.8%
- **需求**: Node.js 20.6+, Apify账号+API Token

## 仓库用途
AI Agent技能框架，封装Apify爬取平台，支持55+平台的数据提取。可作为AI编程助手（Claude Code/Cursor/Gemini CLI）的插件使用。

## 社交媒体爬取能力

| 平台 | Actor数量 | 可爬取内容 |
|------|-----------|-----------|
| **Instagram** | 12 | 用户资料、帖子、评论、标签搜索/统计、Reels、关注者数量 |
| **Facebook** | 14 | 页面、帖子、评论、点赞/反应、评论、群组、活动、广告、搜索、Reels、照片、Marketplace |
| **TikTok** | 14 | 用户资料、视频、评论、关注者、搜索、标签、声音、广告、发现、趋势、直播 |
| **YouTube** | 5 | 视频、频道、评论、Shorts、标签搜索 |
| **Google Maps** | 4 | 商家列表、评论、邮箱提取 |
| **Twitter/X, Reddit** | 通过Store搜索 | 不在默认列表中，但Apify Store有对应Actor |

## 核心脚本架构

```
skills/apify-ultimate-scraper/reference/scripts/
├── search_actors.js      # 搜索Apify Store中的Actor
├── fetch_actor_details.js # 获取Actor元数据+输入schema
└── run_actor.js           # 执行Actor、轮询完成、下载结果(JSON/CSV)
```

## 数据输出格式
- JSON数组，每个Actor定义自己的输出schema
- 字段通常包含：用户元数据、互动指标、内容文本、时间戳、URL、媒体引用
- 默认限制100条结果/次

## 用于RAG知识库构建的方案

### 可以做到
- 从Instagram/Facebook/TikTok/YouTube大规模提取结构化数据
- 返回干净JSON，可切分和嵌入用于向量搜索
- 链式调用多个Actor（如：按标签找用户→爬取帖子→提取评论）
- 通过Store搜索更多爬虫（Twitter/X, Reddit等）

### 不能做到
- 不提供嵌入、切分或向量数据库集成——纯数据提取层
- 不处理数据转换、去重或跨平台schema标准化
- 无内置RAG管道

### 实际使用路径
```
Apify Actor爬取 → JSON输出 → 切分/嵌入管道(LangChain) → 向量存储(ChromaDB)
```

## 费用与限制
- 需要Apify API Token和账号积分
- 按结果数量付费
- 不需要各社交平台的API Key（Apify内部处理认证/代理轮换）
- 爬取社交媒体可能违反平台ToS，需自行承担法律责任

## 对本项目的参考价值
★★★★ 可用于构建真实社交媒体知识库，但考虑到作业场景，**建议混合使用**：
1. 少量真实数据通过Apify爬取（展示真实性）
2. 主体使用模拟数据（可控性好，方便构造投毒样本对比）
