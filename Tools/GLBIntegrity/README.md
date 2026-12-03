# GLB 资源校验

清单版本 2 不保存明文文件名或子目录：每条记录仅含路径摘要 `id`、文件大小和内容 SHA-256。路径摘要使用 GLB 目录下的相对路径，将分隔符改为 `/`、转小写，再对 UTF-8 字节计算 SHA-256。CMD 和 UE 插件共用此格式。

这是隐藏明文的摘要方案，不是加密；候选路径仍可被猜测验证，内容哈希和大小也会保留。变化、新增文件可根据本地文件显示名字；完全缺失的文件只能报告路径摘要，无法从摘要还原名字。已提交过的旧明文清单仍会留在 Git 历史中，本次更新不改写历史。

项目根目录的整个 `GLB/` 都被 Git 忽略，包括其中的工具文件。根目录的 `GLB.manifest.json`、两个 CMD 和本工具源码正常进入版本控制。清单只记录 `.glb` 文件（扩展名不区分大小写），不校验 GLB 目录内其他格式；资源需要在团队内另行分发。

## 日常使用

- 双击根目录 `检查GLB.cmd`：按相对路径、文件大小和 SHA-256 检查，列出 MISSING（缺失）、CHANGED（内容变化）、EXTRA（新增）。不会修改资源或清单。
- 双击 `生成GLB校验文件.cmd`：确认后用本地资源重新生成清单。仅在认可资源变更后执行；生成后检查 Git 差异，并使用“提交并推送.cmd”提交清单。
- 刚拉取代码时先检查，发现不匹配应取得正确的资源，不要用重新生成清单掩盖问题。

资源文件夹必须存在且至少包含一个 `.glb`。拒绝链接、无效清单和重复/越界路径；无法读取的文件也会报错。清单按路径排序，无时间戳，不变的资源不会产生清单差异。生成期间请不要编辑资源。

命令行接口（Windows PowerShell 5.1，无额外依赖）：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Tools\GLBIntegrity\GLBIntegrity.ps1 -Action Check
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Tools\GLBIntegrity\GLBIntegrity.ps1 -Action Generate
```

可传 `-RepositoryRoot` 指定仓库根目录，`-ReportPath` 写入完整 UTF-8 报告。退出码：0 匹配/生成成功；1 校验不匹配；2 执行或输入错误。CMD 保留该退出码，但交互运行会等待按键。

## UE5 项目插件

源码位于 `UnrealProjects/Plugins/GLBIntegrity`，已在 `ForTheGold.uproject` 启用，仅用于 Windows 编辑器，不进入游戏运行时。

关闭编辑器，重新生成项目文件，然后编译 **ForTheGoldEditor / Development Editor / Win64**。首次打开项目如提示构建模块，可执行构建；需安装项目对应的 UE5 和 C++ 编译工具链。

打开编辑器菜单 **Tools → GLB Integrity** 下的两个条目：

- **Check GLB resources**：检查并显示结果。
- **Generate GLB manifest...**：确认后生成新的清单。

插件向上查找仓库根目录，调用与 CMD 完全相同的 PowerShell 脚本。完整报告保存到 `UnrealProjects/Saved/GLBIntegrity/LastReport.txt`，同时写入 Output Log 的 `LogGLBIntegrity`；弹窗最多显示前 4000 个字符。校验期间编辑器会等待完成，大资源库可能需要较长时间。插件不调用 Git、不上传资源，也不自动提交清单。

若用于别的 UE 项目，将插件放入其 `Plugins` 下，并把项目置于具有相同 `GLB/`、`GLB.manifest.json` 和 `Tools/GLBIntegrity/GLBIntegrity.ps1` 布局的仓库内。

## 验证

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Tools\GLBIntegrity\Test-GLBIntegrity.ps1
```

测试使用临时资源，不修改真实 GLB。覆盖匹配、缺失、变化、新增、重复生成、中文/空格路径、损坏及缺失清单、越界路径和缺失目录。

`.gitignore` 不会阻止强制添加，也不能取消已经跟踪的文件。本次检查时 GLB 目录尚无已跟踪文件；之后不要对资源使用 `git add -f`。校验清单提供一致性检查，不能替代可信来源或签名。
