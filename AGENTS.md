# AGENTS.md — 「行于迷域」项目开发与协作规范

> 本文档用于跨对话无缝衔接，记录项目架构、用户确认的规则、踩过的坑（严禁再犯）、环境命令与武将实装进度。每次开始新批次工作前请先核对本文件；每次遇到新机制、新踩坑或完成新批次后必须同步更新本文件。

---

## 1. 项目概览

- **仓库地址**：`https://github.com/Pluto-xzc/Walking-in-the-Realm-of-Mystery.git`（主分支 `main`）
- **线上部署**：Cloudflare Pages — `https://walking-in-the-realm-of-mystery.pages.dev/`
- **两大组成部分**：
  1. **图鉴网站（根目录）**：Docsify 浅色 Apple 风格静态站，目录见 `_sidebar.md`，角色文档在 `gamedata/character/<中文名>.md`，牌堆与机制详解在 `gamedata/cards/` 与 `gamedata/qa/`，压缩后的 WebP 美术资源在 `images/character/`、`images/cardimages/deck/`、`images/excards/`。
  2. **无名杀网页版（`noname/`）**：基于去除了原版音画素材的 `libnoname/noname` v1.11.7 内核 + 独立重构的 Apple HIG 主题与交互层，支持单机 AI（身份 / 对决 2v2 / 斗地主）及房主本地开服联机（`server-launcher/`）。

---

## 2. 武将实装标准工作流（必须严格遵守）

1. **先读图再动手**：按 `_sidebar.md` 批次，使用 `read_file` 以 `MediaResolution: "high"` 读取本批所有武将的 `images/character/<武将名>.webp`，同时读取对应的 `gamedata/character/<武将名>.md` 与 `gamedata/qa/` 中涉及的新机制。
2. **先发理解、待用户指正**：向用户逐一列出每位武将的技能理解与边界疑问（不猜不拍脑袋），**必须等用户确认或指正后再写代码**。
3. **模块化编写**：
   - 技能按子包拆分放在 `noname/character/skills/<pack_name>.js`（导出 `Skills` 与 `Translate` 对象）。
   - 在 `noname/character/xymy.js` 中导入合并，并更新对应 `xymy_cXXX` 的 `skills`、`sex`、`hp`、`maxHp`、`hujia`（移除 `xymy_pending_skill`）。
   - **所有技能名、子技能、状态标记、`round: 1` 产生的 `_roundcount` 都必须写全中文 `translate`**，界面严禁出现 `xymy_*` 英文内部 ID。
4. **验证后再推送（严禁跳过全效果实测！）**：
   - 用 Node 对所有改动 `.js` 执行 `node --check`。
   - 用无头 Edge 实测加载（0 控制台报错、0 HTTP 4xx/5xx、右键面板截图检查）。
   - **必须执行真对局全效果自动化实测**：在无头 Edge 真实对局事件流中，逐一触发**本批新加**每位武将的**每一个技能与每一个分支/选项/转化备份函数/弹窗**，断言状态变更正确且 0 报错/0 告警弹窗，严禁仅查元数据静态字段（仅当改动涉及共享底层或前面批次代码时才回归前面批次，避免无谓耗时）。
   - 若改动了 `noname/noname/` 内核或 `noname/vmod/`，必须用 `esbuild --bundle --format=esm --minify-whitespace --target=es2022` 重新构建 `noname/noname.core.js` 后再验证。
   - 提交并推送至 `origin/main`，同步更新本文件第 7 节进度表。

---

## 3. 已确认的全局规则与共享机制

### 全局规则（用户明确指正，所有武将通用）
- **默认次数限制**：本扩展**只有【杀】和【酒】**存在默认次数限制（仅在**自己出牌阶段内**限一次）；非自己出牌阶段无默认次数限制。若技能未注明「无次数限制」，使用【杀】/【酒】默认计入正常次数。
- **判定区归属**：若技能未明确写「区域内」或「判定区」，角色判定区的牌**不属于该角色**，例如「弃置其一张牌」范围应为 `he`（手牌 + 装备区），不是 `hej`；「弃置场上一张牌」才为 `ej`。
- **伤害类/非伤害类/目标类/一级类型定义**：严格以 `gamedata/qa/special.md` 为准；一级类型仅分为**基本、锦囊（含普通与延时锦囊）、装备**三类；**星神赐福不属于即时牌、伤害类牌及常规牌的类型统计**（已封装 `lib.xymyGetPrimaryType` / `lib.xymyIsInstantCard` / `lib.xymyIsDamageClassCard`）。
- **同一武将共享未知数**：同一武将的多个技能中，若出现同名未知数（如一技能与二技能均有 `X` 或 `Y`），不论是否只在其中一个技能声明，均指代同一个未知数。
- **溢出体力（重要！严禁对普通回复触发）**：常规回复体力（【桃】、【桃园结义】、【药师】、九色鹿【渡苦】、白银狮子等所有未注明「溢出体力」的回复）**一律不转护甲**（满血无效果、超出上限浪费）。**只有明确写明「恢复 X 点溢出体力」或「多余回复值转护甲」的技能/牌**（如百炼嘉维尔、止颂【苦修】弃牌分支、格雷伊【静电释放】）才调用 `lib.xymyRecoverOverflow(player, num)`，将溢出部分转化为等量护甲。
- **默认【闪闪】不可被印**：技能允许“视为使用或打出任意牌/基本牌/锦囊牌”时，默认排除【闪闪】、【影】与星神赐福（已封装 `lib.xymyGetPrintableCards`）。
- **体力调整上限不溢出**：体力调整若目标值超过自身体力上限，未明说时调整至自身体力上限为止，不转溢出护甲（已封装 `lib.xymyAdjustHp` / `lib.xymyAdjustHand`）。
- **复原武将牌**：遵循官方规则——翻回正面并重置连环（`turnOver(false)` + `link(false)`）。
- **没有某阶段 ≠ 跳过某阶段**：天生没有摸牌阶段（如左乐【自明】直接从 `phaseList` 移去 `phaseDraw`）不算被跳过摸牌阶段，不触发通宝【一字落】与凛御银灰【变革已至】。
- **使命技默认规则**：未特别声明时，使命技成功或失败后即失去该使命技（前半段效果不再保留）。
- **护甲上限默认为 5**：未特殊表明上限时，所有角色护甲上限最多为 5 点（已在 `xymy_deck.js` 的 `_xymy_hujia_cap` 全局实现，可用 `player.storage._xymyMaxHujia` 覆写）。
- **虚拟牌与杀同名规则**：「虚拟」指无实体底牌的牌（`!event.cards?.length`，已封装 `lib.xymyIsVirtualDamageCard(event)`）；普/火/雷/刺【杀】未明确区分时牌名均为【杀】。
- **最短路径共用规则**（`lib.xymyChooseShortestPath`）：座次环上顺逆时针等长时由技能发动者自选一条，且由技能发动者自选是否包含起点 A 与终点 B；多目标牌按目标逐个结算。
- **隐匿技与末端体力**：隐匿状态受伤害时防伤登场或回合开始登场触发隐匿技；末端体力失 1 体力并锁定 1 点空上限不可回血（不影响实际 `maxHp`，不转溢出护甲），脱离濒死后解除。
- **无视技能（青钢剑类）**：仅无视「首行」结算（指定/成为目标、使用牌时），进入伤害阶段立刻解除，不封锁卖血技。
- **「不能因此发动技能」/「平等」类**：仅封锁需主动使用或触发发动的技能/装备，纯永续效果（仅含 `mod` 且无 `trigger`/`enable`）不受影响。
- **公开离开手牌区**：包含弃置、使用、打出、拼点、展示、重铸、熔铸，以及**将此牌用作转化牌的底牌**（`lib.xymyIsPublicHandLeave` 已实现）。
- **实勾玉**：增加/减少 1 点体力上限并令体力值直接增加/减少 1，**不触发恢复/失去体力事件**（已封装 `lib.xymyRealGouyu(player, num)`）。
- **衍生牌【影】**：基本牌，始终为黑桃 A，不能主动使用或打出，离开区域进入弃牌堆时销毁（手牌转移不销毁；已封装 `lib.xymyCreateYingCard()` 与 `lib.xymyIsYing(card, player)`）。
- **调整**：手牌调整视为摸/弃牌；体力调整不视为回血/失血/受伤；当前值等于目标值时可触发但无事发生。
- **乘势**：满足技能描述中所有分支条件后，于结算后触发乘势效果。
- **韵律技**：转换技变种，起始为 ①，仅在达成「转韵」条件时切换选项。
- **周始**：转换技或韵律技从第一项顺序使用到最后一项后触发（韵律技仅最后一项首次结算后触发，需重回第一项刷新）。
- **阵法技（X/Y）**：初始 X 点术法，上限 Y 点，于「每轮结束后」和「自己用【桃】回复体力」时 +1。
- **未注明界/谋默认标准技能**：技能引用三国杀原版技能名（如「破军」「无双」）且未注明「界」「谋」时，默认取标准版（如新标破军为扣牌版）。
- **直接恢复体力至 1**：如折桠【无我入春时】、送葬人【清理协议】中的「进入濒死时恢复体力至 1」，均跳过求桃直接回到 1 体力。
- **跨回合连招与连续计数**：如燧石【直冲】的连续目标计数与【刺拳】的连招均支持跨回合延续。
- **「任意张」默认至少 1 张**：技能写「任意张」且未明说「可以为 0」时，默认选择至少 1 张。
- **蓄谋机制（`lib.xymyXumou`）**：已封装于 `xymy_deck.js`，扣置判定区 LIFO 栈，不可移动、对所有人（含持有者与罗宾）均不可观看（仅玛恩纳【未照耀的荣光】弃牌时对其可见且可弃置），**判定阶段**（`phaseJudgeBegin`，`priority: -10`，晚于判定阶段开始时技能、早于常规延时锦囊判定）按后进先出依次使用（同名限 1 次，不能用则弃剩余全部）。
- **真正“标记”口径（`lib.xymyTrueMarkKeys` / `lib.xymyHasTrueMark`）**：目前全部已实装武将与牌堆中，仅年“鉴”、双月“月”、棘刺“毒”、深靛“柔光”、惊蛰“疑雷”、冰川纱夜“伞”、永恒的缘分锁链“指”属于真正标记；艾拉地雷、止颂利刃计数、老鲤减伤、泥岩、杜卡雷、海蒂“信”、锦盒“礼”均不算标记。
- **通用属性伤害（`xymy_attr`）**：无具体火/雷性质的通用属性伤害，已加入 `lib.nature` 与 `lib.linked`，可传导铁索连环并满足 `lib.xymyIsElementalDamage`，但不触发藤甲火焰伤害 +1。
- **智囊牌与衍生牌【瑕】**：智囊牌（`lib.xymyIsZhinang`）默认包含【无中生有】、【过河拆桥】、【无懈可击】及位于【瑕】上侧的牌；【瑕】（`xymy_xia`）可置于判定区或 5 个装备栏之一（各至多 1 张，不参与判定），离场或宿主阵亡时销毁且上下侧牌入弃牌堆；判定区非延时牌（如焰尾【闪】、望【瑕】）均通过 `noEffect: true` 跳过判定阶段。
- **重铸/熔铸他人牌归属**：无论由谁发起，「A 重铸 B 的牌」或「A 熔铸 B 的牌」摸牌均归**原持有者 B**（已封装 `lib.xymyRecastOther` / `lib.xymyRongzhuOther`）。
- **每次伤害 vs 每点伤害**：未明确写「每受到 1 点伤害」时（如维什戴尔【余残念】），按**每次伤害事件**触发 1 次。
- **点燃 / 分发 / 否极技**：点燃手牌（`xymy_dianran` 标记）使用无距离与次数限制，非使用/打出被弃置（含重铸/熔铸）按原持有者每累计 2 张受 1 点无来源火伤并派发 `xymyIgniteDiscardAfter`；分发（`lib.xymyDistributeCards`）尽量均分其余存活角色，余数自选不同角色各 1 张；否极技全部选项用尽后重置全部选项。

### 已封装的共享工具（`noname/card/xymy_deck.js`）
- `lib.xymyExileCards(player, cards)`：移入独立除外区（`player.storage.xymy_exile`，仅本人可见明细，阵亡入弃牌堆）。
- `lib.xymyRevealHand(player, cards)` / `lib.xymyConcealHand(player, cards)`：手牌明置/暗置（已接入 `card.js` 的 `isKnownBy`，转移给他人时自动解除；暗置触发 `xymyConcealAfter` 事件）。
- `lib.xymyIgnite(player, cards)` / `lib.xymyExtinguish(player, cards)` / `lib.xymyIsIgnited(card)`：手牌点燃/熄灭/状态查询（全局 `xymy_dianran_mod` + `_xymy_dianran_discard` 自动结算，右键详情可见）。
- `lib.xymyGetCentralZone()` / `lib.xymyDistributeCards(actor, cards)` / `lib.xymyHasFullColor(p)` / `lib.xymyMatchColor(c, col, p)` / `lib.xymySameColor(c1, c2, p)` / `lib.xymyRecastOther(a, b, cards)` / `lib.xymyRongzhuOther(a, b, cards)`：中央区牌查询、分发机制、巫恋【无字诅咒】全颜色判定、重铸/熔铸他人牌统一封装。
- `lib.xymyDiaoli(player, expire)` / `lib.xymyDiaoliReturn(player)`：调离状态（`xymy_diaoli_state`，退出距离结算、不可成为目标、不可用牌）与调回登场（派发 `xymyDiaoliReturn` 事件；含 `forceOut: true` 与 `isAlive()` 检查）。
- `lib.xymyRevealDeckTop(card)` / `lib.xymyIsDeckRevealed(card)` / `lib.xymyGetDeckRevealedCards()`：牌堆顶公开明置（被任意角色获得时保留明置标记，进入弃牌堆/判定后自动清除）。
- `lib.xymyGrantFateTurn(player, num)` / `_xymy_fate_turn_runner`：命运回合授予与轮末按座次依次执行调度器。
- `lib.xymyEnterForm(player, formKey, specs)` / `lib.xymyExitForm(player, formKey)` / `xymy_form_huan` / `xymy_form_mo`：通用「入幻 / 入魔」三形态切换系统（遵循 `R.md`：不共享体力与上限、共享区域牌、退回原形态恢复离开前剩余体力、魔形态每轮未造伤失 1 血、退魔失 1 血摸 2 牌，派发 `xymyEnterFormAfter` / `xymyExitFormAfter`）。
- `xymy_skip_all_prompts` / `lib.xymyGetNonEquipDamageNames()`：跳过之后所有询问状态（封锁响应、求桃及非锁定触发技）与非装备伤害类牌名集合。
- `lib.xymyIsPublicHandLeave(event, player, card)`：判断是否公开离开手牌区。
- `lib.xymyCreateUseCostSkill({ checkCanPay, payCost, markText, intro })`：通用「须支付 Cost 否则不能使用/打出」技能工厂。
- `lib.xymyGetPrimaryType(card)` / `lib.xymyGetRawPrimaryType(card)` / `lib.xymyIsInstantCard(card)` / `lib.xymyIsDamageClassCard(card)`：统一牌类型判定（延时与普通锦囊同属 `trick`，星神赐福不计入；`GetRawPrimaryType` 专供 `mod.cardname`/`cardsuit`/`cardnumber` 防递归）。
- `lib.xymyCreateYingCard()` / `lib.xymyIsYing(card, player)` / `lib.xymyRealGouyu(player, num)`：衍生牌【影】与实勾玉共享实现。
- `lib.xymyIsVirtualDamageCard(event)` / `lib.xymyGetSeatRing()` / `lib.xymyGetShortestPaths(from, to)` / `lib.xymyChooseShortestPath(actor, from, to, label, scoreFn)`：虚拟伤害牌判定与座次环最短路径共享实现。
- `lib.xymyGetTargetCategory(card, useRaw)` / `lib.xymyGetPrintableCards(opts)` / `lib.xymyRecoverOverflow(player, num)` / `lib.xymyAdjustHp(player, targetHp)` / `lib.xymyAdjustHand(player, targetCount)` / `lib.xymyGetGainedCards(event, player)` / `lib.xymyIsPassiveDiscard(event)`：按目标数分类、可印牌池（排除闪闪/影/赐福）、溢出体力恢复（仅限明写溢出体力技能）、体力/手牌调整、兼容获牌读取与被动弃置判定。
- `lib.xymyDisableEquip(player, eq)` / `lib.xymyRestoreEquip(player, eq)` / `lib.xymyGetDisabledEquips(player)` / `lib.xymyGetDisabledSkills(player)` / `lib.xymyRestoreSkill(player, sk)` / `lib.xymyTrueMarkKeys` / `lib.xymyHasTrueMark(player)` / `lib.xymyHasCappedMark(player)` / `lib.xymyRemoveAllMarks(target, actor)`：单件装备失效恢复、失效技能统一查询恢复、真标记白名单判定、上限标记判定与全标记移除联动回调（`xymyOnMarkRemoved`）。
- `lib.xymyIsElementalDamage(event)` / `lib.xymyIsZhinang(card, player)` / `lib.xymyGetAllXias()` / `lib.xymyHasXia(player)` / `lib.xymyIsShiqi(target)` / `lib.xymyDestroyXia(xiaCard)`：属性伤害（含 `xymy_attr`）判定、智囊牌判定、望衍生牌【瑕】与“失气”状态共享工具。
- `lib.xymyYunlvRegistry` / `lib.xymyRegisterYunlv` / `lib.xymyGetAllYunlvOnField()` / `lib.xymyTurnYunlv(owner, skillId)`：全局韵律技注册表与统一转韵（覆盖埃拉托、极光、今井莉莎、白金磷子、凑友希那、若叶睦、宵崎奏、三角初华等，并自动派发 `xymyStateChange` 供状态回退联动）。
- `lib.xymyBeginSameResolution()` / `lib.xymyEndSameResolution()` / `lib.xymyNoteResolutionSuits()` / `lib.xymyGetCurrentResSuits()`：跨牌「同一结算」块（含延迟濒死队列）与当前结算出现过花色追踪（白金磷子【怯懦的琴键】/【前行的决心】）。
- `lib.xymyEmitStateChange(info)` / `lib.xymyDisableSkillTemp(player, sk)` / `lib.xymyDisableVisibleCardTemp(owner, card)` / `lib.xymyHasDisabledCard(player)` / `lib.xymyIsUninjured(player)` / `lib.xymyCanUseForce(player, card, ignoreDistance)`：统一技能/武将状态变更派发、临时技能/可见牌（装备/判定/明置手牌）失效与清理、视为未受伤（冠以假面）及非出牌阶段安全用牌校验。
- `lib.xymyLinkHandCards(player, cards)` / `lib.xymyUnlinkHandCards(player, cards)` / `lib.xymyIsLinkedCard(card)` / `lib.xymyGetPrevCentralZone()` / `lib.xymyAllBlessingNames` / `lib.xymyResetPlayerTurnUsed(target)` / `_status.xymyGameUsedNames` / `_status.xymyTurnSuitRuns`：手牌「横置牌」(`xymy_hengzhi`) 联动弃置/获得（`_xymy_hengzhi_cascade_discard` / `_xymy_hengzhi_cascade_gain`）、上回合中央区快照、全部 12 张星神赐福牌名表、重置本回合已用牌/技次数、本局已用牌名集合与本回合连续同花色用牌记录。
- `card._xymyVulcanSlot`（`noname/noname/get/index.js` 的 `get.subtype` 已支持）：支持将非装备牌临时置入指定装备栏位。

---

## 4. Noname v1.11.7 踩坑清单（严禁再犯！）

1. **延时锦囊 `effect` 参数**：签名必须是 `async effect(event, trigger, player, result)`，判定结果在第 4 个参数 **`result`**，不是 `event.result`（可用 `const jres = result || event.result` 兜底）！
2. **`viewAs` 技能必须配 `viewAsFilter(player)`**：若转换【无懈可击】/【闪】/【杀】的技能漏写 `viewAsFilter(player)`，`player.hasWuxie()` / `hasShan()` 会恒返回 `true`，导致没无懈也疯狂弹询问！
3. **响应【杀】是 `chooseToUse`，不是 `chooseToRespond`**：防御【杀】的转【闪】装备/技能（如精银甲）必须写 `enable: ["chooseToUse", "chooseToRespond"]`，仅写 `chooseToRespond` 在被杀时完全不生效。
4. **可能被 `useCard` 的被动/诅咒牌必须带 `async content() {}`**：否则调用 `player.useCard(card, ...)` 时 `ContentCompiler.js` 会报 `Cannot read properties of undefined (reading 'compiled')`。
5. **多时机触发器禁止靠 `trigger.name` 区分时机**：例如 `["damageBegin1", "damageBegin4"]` 的 `trigger.name` 都是 `"damage"`，`["judgeAfter", "judgeBegin"]` 都是 `"judge"`，`["phaseUseBegin", "phaseUseEnd"]` 都是 `"phaseUse"`！**一律拆成单时机子技能用 `group: [...]` 组合**，既清晰又能独立设 `priority`。
6. **`player.draw(n).forResult()` 返回对象而非数组**：返回值是 `{ bool: true, cards }`，取牌一律写 `Array.isArray(r) ? r : (r?.cards || [])`。
7. **`player.getExpansions(tag)` 按 `gaintag` 过滤**：`addToExpansion(...).set("gaintag", [markSkillName])` 的 tag 必须与 `getExpansions(markSkillName)` 和标记技能名一致。
8. **覆写 `standard`/`extra` 原版牌或技能**：`loading.js` 默认跳过已存在的 key，覆写原版内容必须在 `lib.arenaReady.push(...)` 中再次赋值。
9. **手牌可见性方法名是 `card.isKnownBy(player)`**（不是 `isKnownTo`）。
10. **摸牌阶段得牌触发防循环**：如【毒】摸牌阶段交出，必须检查 `player === _status.currentPhase && event.getParent()?.name === "draw" && event.getParent(2)?.name === "phaseDraw"`，防止他人通过 `giveAuto` 获得时无限递归。
11. **不可跳过摸牌阶段**：`phaseDrawSkipped` 中严禁调 `player.insertPhase()`（那会给一整回合！），应调 `await player.phaseDraw()` 并加防重入标记。
12. **闪闪抵消杀的触发目标**：`shaMiss` 触发在 `sha` 事件上，防御方应监听 `trigger: { target: "shaMiss" }`，不是 `player: "shaMiss"`。
13. **`selectCard` 函数 0 参调用 & `chooseButton` 必须配 `check`**：`get.select(fn)` 调用 `fn()` 不传 `player`！必须在 `chooseButton.backup(links, player)` 中使用第 2 参 `player`（或 `_status.event.player`）计算并返回常量 `selectCard: 1 / -1`；且所有 `chooseButton` 应配 `check(button)` 与 backup 的 `check(card)`。
14. **`skillBlocker` 注册机制与防无限递归**：`global` 子技能与 `equipSkill.init()` 都不会自动把拦截器注册进角色 `storage.skill_blocker`——角色技能需在临时/状态技能的 `init`/`onremove` 中显式调用 `p.addSkillBlocker(name)`/`removeSkillBlocker(name)`，装备牌需用 `async onEquip`/`async onLose`。**严禁在 `skillBlocker` 内调用不带第 4 参 `false` 的 `hasSkill()`**（必须用 `cur.hasSkill(sk, null, true, false)`，否则引发 `filterSkills → is.blocked → skillBlocker → hasSkill` 无限递归死循环！）；同时 `skillBlocker` 必须显式放行自身及同前缀状态技能，防止自我封锁（如 `xymy_rongxin_disabled`）。检查技能是否被封锁的引擎 API 是 `get.is.blocked(skill, player)`（不是 `player.isBlocked`）。
15. **自定义发起【无懈可击】响应保护**：在 `_wuxie` 之外调用 `chooseToUse({ type: "wuxie" })` 会触发 `standard.js` 读取 `event.getParent(2)._trigger.name` 崩溃；已在 `xymy_deck.js` 的 `arenaReady` 对 `lib.card.wuxie.content` / `contentBefore` 增加空 `_trigger` 保护。
16. **文本按钮弹窗类型是 `"textbutton"`**（不是 `"tdnodes"`），例如 `[[["spade", "♠ 黑桃"], ...], "textbutton"]`。
17. **`player.useCard` 次数参数与 `directHit`**：布尔参为 `addCount`（`true` 计入次数、`false` 不计入）；`useCard` 刚创建的 `next` 尚未初始化 `directHit` 数组，设置不可响应必须写 `next.set("directHit", [t])`（严禁 `next.directHit.add(t)`）。
18. **`content.equip` 的 VCard 转换与临时 `loseAfter`**：装备牌实际执行应调 `await player.equip(card)`（`$equip` 仅播放动画）；`content.equip` 会把实体牌包成新 `VCard` 并先触发一次 `loseAfter(type: "equip")`。`get.subtype`、`get.subtypes` 与 `content.equip` 已支持 `_xymyVulcanSlot` 透传；清理 `_xymyVulcanSlot` 的 `loseAfter` 必须跳过 `event.type === "equip"`；读取装备栏应使用 `player.getVCards("e")`。
19. **`dyingBegin` 追溯上游伤害事件**：`damage` 扣血经由 `changeHp` 进入 `dying`，`event.reason` 可能是 `changeHp` 而非 `damage`，须写 `(event.reason && event.reason._flag) ? event.reason : event.getParent("damage")`。
20. **`noname/noname.core.js` 单文件核心包构建规范**：`esbuild` 打包严禁启用 `--minify-syntax` 或 `--minify-identifiers`（会破坏 `StepCompiler` 的 `"step 0"` 字符串与变量名），仅使用 `--bundle --format=esm --minify-whitespace --target=es2022`。
21. **`_` 前缀全局技能的 `mod` 与 `global` 触发器陷阱**：`_` 前缀技能**不会**自动注册 `mod` 钩子（全局 `mod` 技能必须用非 `_` 名称并在 `arenaReady` 中调用 `lib.skill.global.add(name)`）；且 `_` 前缀技能若写 `trigger: { global: ... }`，会在**每名存活角色上各触发一次**（5 人场会执行 5 次！），作用于当前行动者的全局触发器一律写 `trigger: { player: ... }`。
22. **牌面属性修改 `mod` 钩子名**：修改牌名/花色/点数的 `mod` 钩子依次为 `cardname(card, player)`、`cardsuit(card, player)`、`cardnumber(card, player)`（**不是** `mod.number`！）；修改牌颜色没有 `mod.cardColor`——`get.color` 会优先读取实体牌/VCard 上的 `card.color` 属性（可在不破坏原花色的前提下令黑牌视为红色），未设置时才回退到 `get.suit`。且在 `mod.cardname`/`cardsuit`/`cardnumber` 内严禁调用 `get.type`/`get.name`（必须用 `lib.xymyGetRawPrimaryType` 防无限递归）。
23. **`useCard` 单目标结算替换与结算后监听**：`useCard` 第 12 步对单目标结算时**不存在** `useCardToBefore` / `useCardToAfter` 事件！监听特定牌单目标结算后应写 `trigger: { player: ["<cardName>After"] }`；在 `useCardToTargeted` 中修改牌事件必须操作 `const useEvt = trigger.getParent()`（`trigger` 只是单目标 `emptyEvent`），要替换某目标结算只需 `useEvt.excluded.add(t)` 并监听 `useCardToExcluded`。
24. **出牌阶段外校验 `cardEnabled`**：在 `damageEnd`/`useCardAfter` 等非出牌阶段时机校验 `lib.filter.cardEnabled(vcard, player)` 时，必须传入第 3 参 `"forceEnable"`，否则 `enable: true` 的牌会因不在出牌阶段而被误判不可用。
25. **`mod.cardEnabled`/`cardRespondable` 接收 `VCard`**：引擎先调 `get.autoViewAs(card)` 再进 `mod.cardEnabled`，因此 `get.itemtype(card) === "card"` 恒为假；拦截原生手牌须检查 `Array.isArray(card.cards) && card.cards.some(c => get.position(c) === "h")`。查询次数上限数值用 `player.getCardUsable(card)`（`lib.filter.cardUsable` 返回布尔）。
26. **触发失技事件必须用 `changeSkills`**：同步 `player.removeSkill(sk)` 不会派发 `changeSkillsAfter` 事件，需要联动失技触发（如子月【狩猎时刻】）的技能增删必须使用 `await player.changeSkills(addList, removeList)`。
27. **`player.equip(vcard)` 必须传真 `VCard` 实例**：构造自定义/替换装备须用 `get.autoViewAs({ name, suit, number }, [card])`，不可传普通对象字面量，否则 `addVirtualEquip` 报 `cardx.initID is not a function`。
28. **伤害减至 0 取消不触发 `damageAfter`**：在 `damageBegin1` 将伤害减至 ≤0 并 `trigger.cancel()` 时，引擎会跳过 `damageAfter`；若有结算后追击效果（如麒麟R夜刀【鬼人化】异选送雷杀），须在取消分支内同步触发。
29. **`player.addMark(sk, n)` 不会自动挂载技能**：只调用 `addMark` 仅存计数与标记，不会激活 `sk` 上的 `mod` 与 `trigger`！凡自带效果的标记技能（如深靛“柔光”、老鲤“和待四方减伤”）必须同步 `addSkill(sk)`，清零时再 `removeSkill(sk)`。
30. **`actionHistory` 无 `"loseHp"` 键**：引擎仅记录 `useCard/respond/skipped/lose/gain/sourceDamage/damage/custom/useSkill`，调用 `player.getHistory("loseHp")` 会直接抛出 `Cannot read properties of undefined`；追踪本回合失血需通过 `loseHpAfter` 自记。
31. **`event.getParent(name)` 未找到时返回真值 `{}`**：`getParent(level, forced)` 默认 `forced=false` 返回 `{}`（布尔为真！）；凡用于条件判断（`!event.getParent("phaseDraw", true)`）必须传第 2 参 **`true`** 才会返回 `undefined`。
32. **`gainAfter` 无 `event.getg(player)`**：`getg` 仅在 `loseAsync` 上存在，`gain` 事件需读 `event.cards`（统一改用 `lib.xymyGetGainedCards(event, player)`）；同时 `player.give`/`顺手牵羊` 内部调 `owner.lose(..., getlx: false)` 并在 `gainAfter` 报告失牌，因此监听失牌必须包含 `global: ["gainAfter", "loseAsyncAfter", ...]`。
33. **`arrangeTrigger` 按座次外层循环 & `locked` ≠ `forced`**：`global: "phaseEnd"` 按座次先后执行，若 A 依赖 B 在回合结束时弃的牌（如死芒【“生”予祝福】→【“死”赋恶诅】），后者必须挂在 `phaseAfter`（并将回合末记录清理放到下回合 `phaseBeginStart`）；另外 `locked: true` 仅表锁定技标签，触发技必须显式写 `forced: true` 否则 AI 默认取消。
34. **满血 `player.recover` 的 `filterStop` 与溢出体力隔离**：原版 `recover` 在 `isHealthy()` 时直接 `finish()` 跳过 `recoverBefore`；`xymy_deck.js` 仅对显式带 `_xymyOverflowRecover = true`（即通过 `lib.xymyRecoverOverflow(player, num)` 发起的「恢复溢出体力」）的事件放行满血 `recover` 并转护甲，常规 `player.recover(n)` 保持原版满血拦截且不转护甲。
35. **`loseBefore` 无 `event.hs`**：`lose` 在内容执行中才填充 `event.hs` 并清除非 `eternal_` 的 `gaintag`（同时写入 `event.gaintag_map`）；在 `loseBefore` 快照手牌标记必须遍历 `event.cards` 并以 `get.position(c) === "h"` 过滤。
36. **自定义事件派发必须用 `setContent("emptyEvent")`**：`game.createEvent(name, false)` 关闭了自动 `Before`/`After`，若配空函数 `async () => {}` 则完全不触发监听器；正确写法是 `ev.setContent("emptyEvent")`（`emptyEvent` 会直接 `await event.trigger(event.name)`），且事件名与监听器名称保持一致（如 `"xymyYinniAppear"`、`"xymyConcealAfter"`、`"xymyIgniteDiscardAfter"`）。
37. **无视护甲用原生 `trigger.nohujia = true` & 禁止子技能嵌套 `group`**：`damage` 事件原生支持在 `damageBegin1` 设置 `trigger.nohujia = true` 无视目标护甲（切勿手动临时清零再恢复 `victim.hujia`）；另外 Noname 不会自动展开子技能内部的嵌套 `group`，所有子技能须直接平铺在父技能的 `group` 数组中。
38. **动态召唤随从必须用 `game.addPlayerOL` / `game.removePlayerOL`**：严禁调用已废弃的 `game.addFellow` / `game.removePlayer`（不更新 `ui.arena.setNumber`、不顺移原角色 `dataset.position`、不广播联机客户端会导致重叠与客机错乱）；移除随从前必须先归还 `game.me` 操控权并 `delete osti.ws`（避免 `removePlayerOL` 把召唤者客户端移入旁观队列），且必须在 `arenaReady` 注册召唤武将保证客机渲染正常。
39. **休整唤醒必须走原生 `player.rest({ type: "round", count: 1 })`**：处于 `.out`（休整/移出游戏）的角色不会触发未声明 `forceOut: true` 的 `phaseBegin` 触发器；使用原生 `rest({ type: "round", count: 1 })` 会由内置 `_rest_return`（带 `forceOut: true`）在下一个**额定回合**的 `phaseBefore` 自动调用 `restEnd()` 复活（且不会在他人回合或额外回合误醒）；离场时须同步清理 `_status._rest_return[playerid]`。
40. **随从胜负隔离与 9～10 座布局**：随从角色标记 `_xymyIsSummon = true`、`_xymySummoner = summoner`、`_trueMe = summoner`、`identity = "xymy_summon"`；已在 `noname/noname/get/index.js`（`population` / `attitude`）、`noname/noname/library/index.js`（联机 `result`/`tempResult` 代理回传）、`mode/{identity,doudizhu,versus}.js`（胜负与 `dieAfter` 跳过）和 `xymy-theme.css`（`data-number="9"/"10"` 顶部单弧坐标）统一支持。
41. **`mod.attackRange` 仅接受 2 个参数**：引擎调用 `game.checkMod(player, range, "attackRange", player)`，签名必须为 `attackRange(player, num)`（严禁写成 `(from, to, num)`，否则 `num` 为 `undefined` 返回 `NaN`）。
42. **禁止在触发器中 `await trigger.neutralize()`**：`neutralize()` 会在祖先事件 `trigger` 上派发 `eventNeutralized` 并等待其完成，在子触发器内直接 `await` 会造成 `game.loop()` 异步死锁；应效仿原版 `wuxie` 直接调用 `trigger.neutralize()`（不带 `await`）。
43. **判定区非延时牌与 `chooseUseTarget` 参数对象**：要在判定区存放非延时牌（如焰尾【闪】、望【瑕】）并跳过判定阶段，须为对应卡牌设置 `noEffect: true`（否则 `addJudge` 直接弃置之）；另 `chooseUseTarget` 位置布尔参固定 `true -> forced`、`false -> addCount = false`，传参一律使用对象 `{ card, cards, forced, addCount }`。
44. **禁止覆盖全局追踪 `Set` `_status.xymyTurnUsedNames`**：`xymy_deck.js` 的 `_xymy_turn_use_track` 已每回合维护 `_status.xymyTurnUsedNames` / `xymyTurnUsedSuits` / `xymyTurnUsedTypes` 三个 `Set`，直接读取复用即可，严禁以同名覆盖为非 `Set` 对象。
45. **`event.getParent("name")` 判空必须传第 2 参 `true`**：未传第 2 参时，若祖先链不含 `"name"` 引擎会返回一个空 `GameEvent` 实例（恒为真值！），做存在性判断一律写 `event.getParent("name", true)`。
46. **`player.canUse()` / `player.hasUseTarget()` 在非出牌阶段会恒返回 `false`**：引擎内部无参调用 `lib.filter.cardEnabled(card, this)`（不传 `"forceEnable"`），在 `xymyYinniAppear` / `xymySkillDisabled` / 令他人用牌等非本人出牌阶段上下文中一律改用 `lib.xymyCanUseForce(player, card, ignoreDistance)`。
47. **响应自身被 `skillBlocker` 封锁的子技能不可放在原技能 `group` 中**：当主技能被封锁时，`player.getSkills()` 会直接跳过主技能且不展开其 `group`；监听「该技能失效时」或「失效自身后继续执行」的触发器必须写成全局 `_` 触发器（如 `_xymy_dishisandaofangzhe_on_disable`、`_xymy_wujuweisixian_after`）。
48. **跨牌暂存窗口严禁放 `ui.ordering`，跳过判定须调 `addJudge`**：每次 `useCard` 结束的 `ui.clear()` 会把 `ui.ordering` 内所有牌扫入弃牌堆，像白金磷子【前行的决心】这类多牌窗口须暂存在 `ui.special`；跳过判定区牌须调用 `await player.addJudge(card)`（不能仅插回 DOM，否则 `vcardsMap.judges` 丢失）。
49. **`dyingBefore` 取消/延迟濒死须同步移出 `_status.dying`**：引擎 `dying` 步骤 0 在触发前或触发时可能将角色推入 `_status.dying`，若只调用 `trigger.cancel()` 而不执行 `_status.dying.remove(player)` 与 `trigger.nodying = true`，`player.isDying()` 会永久残留导致后续无法再进入濒死。
50. **调离（`.out`）角色上的触发器与调回必须声明 `forceOut: true` 且校验 `isAlive()`**：`player.classList.add("out")` 会使 `player.isOut() === true`、`player.isIn() === false`，引擎触发器调度器会跳过未声明 `forceOut: true` 的技能；对调离中角色发起的交互弹窗（如 `chooseBool`）须附 `.set("includeOut", true)`，调回函数 `lib.xymyDiaoliReturn` 须校验 `player.isAlive()` 而非 `player.isIn()`。
51. **拦截牌自身效果的摸牌须排除技能派生摸牌**：在 `drawBegin` 监听并追溯 `event.getParent("useCard", true)` 时，应同时检查 `!event.getParent()?.skill`（如伊洛玛丽【坚决的想法】），避免该牌结算过程中触发的其他技能摸牌被误当作牌面自身效果增减。
52. **`addTempSkill(sk, { global: "phaseAfter" })` 会在该技能自身的 `phaseAfter` 触发前被移除**：凡需在回合结束后执行一次并自清理的延迟触发器（如黑塔【天才的计策】冰杀、波提欧【绝命对峙】重置、停云明置结束）须使用 `addSkill` 并在触发器 `content` 内自行 `removeSkill`。
53. **限定技/昂扬技 `awakenSkill` 后不再展开其 `group`**：位于 `player.awakenedSkills` 中的技能不会再展开其 `group` 子技能；监听昂扬技重置条件的触发器（如驭空【天阙鸣弦】昂扬重置）必须写成全局 `_` 触发器（同坑 #47）。
54. **`damage.filterStop()` 在 `damageBegin1..4` 期间一旦 `num <= 0` 即立刻终止并派发 `damageZero`**：`arrangeTrigger` 每步都会检查 `trigger.filterStop()`，一旦某技能将伤害减至 `≤ 0` 便会跳过后续 `damageBegin` 触发器直接 `finish()`（且不触发 `damageCancel`）；若技能须在减伤后仍可响应增伤救回（如知更鸟【倒悬的弦宫】），须在 `damageBegin1` 包装 `trigger.filterStop` 暂缓至 `damageBegin4` 末并兜底 `damageZero` / `damageCancel`，同时用 `priority: -999` 终结标记确保 `num <= 0` 绝不漏入 step 4。

---

## 5. UI / 样式 / 性能与 Cloudflare Pages 规范

- **主题加载**：禁用原版暗色 `theme/simple/style.css`；`noname/xymy-theme.css` 作为最后加载的唯一主题（`lib.init.promises.css(lib.assetURL || ".", "xymy-theme", void 0, true)`）。
- **字体清晰度**：使用开源 `LXGW WenKai Lite` Regular(400)+Bold(700)；**严禁给 `.dialog` 加 `backdrop-filter: blur(...)`**（会导致 Windows Chromium 字体发糊）；选将筛选选中态 `.tdnode.thundertext` 统一苹果蓝底白字。
- **提示框圆角**：`#arena > .dialog.prompt` / `.dialog.nobutton` 必须用 **`border-radius: 16px`**（禁止 `99px`，否则多行技能提示框会变成大椭圆球），且内部 `.content-container` 与 `.content` 设为 `position: static; height: auto`。
- **牌桌元素排布**：
  - 名字在立绘正上方自动换行；身份在名字右/血条上外侧交接处；装备在立绘外侧左（严格顺序：`武器 → 防具 → 宝物 → -1马 → +1马`）；护甲盾牌 + 血条 + 手牌数在立绘外侧右；铁索连环仅斜 `.avatar` `-4.5deg`。
  - **武将牌下方 `.player > .marks` 与 `.player > .judges` 全部隐藏**，所有判定牌、标记、扣置牌、木牛流马存牌、轮次技状态、明置手牌、除外区统一整合进 **右键角色详情弹窗（`noname/xymy-ui.js`）**。
  - **关闭鼠标悬停自动弹出原版介绍框**（`hover_all = false`，`setIntro` 不绑定 `hoverplayer`）。
  - 右键角色技能栏过滤 `equipSkill`（避免与「当前装备」栏重复出现“暂无说明”）。
- **首屏与国内网络加载优化（核心单包架构）**：
  - 将原版 253 个碎片化静态 ES 模块（27 层串联瀑布、5.57 MB）精简替换掉 `core-js-bundle`（947 KB）、`crypto-js`（72 文件）、`jszip`/`pako`（80 文件）、`source-map`（12 文件）、懒加载 `pinyin-pro`（439 KB），再用 `esbuild --bundle --format=esm --minify-whitespace` 打成单文件 **`noname/noname.core.js`**（Brotli 仅 ~460 KB、1 次请求），`<script type="importmap">` 将 `"noname"` 指向 `"./noname.core.js"`，使模拟国内 350ms 弱网冷启动从 >45 秒超时降至 ~8 秒，600ms 极限移动网也可 ~16 秒稳定进入。
  - `noname/index.html`（及 `noname/vmod/index.js`）仅加载 `noname.core.js` 与 `xymy-ui.js`，移除 `<head>` 阻塞式 `wenkai.css`（改为在 `xymy-ui.js` 启动完成后动态注入，避免 25 个 `.woff2` 字体抢占启动带宽）；内联完整 ES2020–ES2026 轻量兜底（`URL.canParse`/`URL.parse`/`Promise.try`/`Promise.withResolvers`/`Promise.any`/`Promise.allSettled`/`Iterator.zip`/`Object.groupBy`/`Map.groupBy`/`Object.hasOwn`/`Array.prototype.{at,findLast,findLastIndex,toSorted,toReversed,toSpliced,with}`/`String.prototype.{at,replaceAll}`/`structuredClone`/`Set` 全部 7 个集合方法/`replaceChildren`），避免移除 `core-js-bundle` 后在 Chromium < 128 及国产壳浏览器（星愿/360/QQ等）报错；慢网 20 秒温和提示不中断下载、90 秒最终超时（`configLoadTime` 同步放宽至 90 秒）。
  - `noname/noname/init/index.js` 禁用隐藏 iframe `SandboxRealms`（`sandboxEnabled = false`），用 `DOMContentLoaded` 替代 `window.onload`，为 `indexedDB.open` 增加 3 秒超时与内存回退；`noname/noname/entry.js` 跳过 404 的 `build-info.json` 请求并禁止阻塞式 `window.confirm()`；`noname/vmod/preload-helper.js` 跳过冗余 deps 预加载并自带 2 次重试。
  - `card.js` 牌面图片必须保留 `loading="lazy" decoding="async"`，防止开局并发下载 173 张隐藏牌堆图。
  - **图片加载四层优化（兼顾 GitHub Pages 与 Cloudflare Pages）**：
    1. `images/thumb/{character,deck,cardimages}/` 存放 510 张轻量 WebP 缩略图（总计 ~7.05 MB：武将 240×340 平均 18 KB、卡牌 220×310 平均 11 KB；**新增武将或卡牌图片时记得同步生成对应缩略图**，若漏生成则由 `sw.js` / `onerror` 自动回退原图）。
    2. `polyfill.js` 对 `.button.character` 启用 `IntersectionObserver` 懒加载（212 武将选将首屏仅下载可视 ~15 张缩略图 ≈ 270 KB，原 34.7 MB）；牌桌立绘、手牌、弃牌堆小卡均走缩略图，**图鉴网站与游戏右键详情**保持原版高清大图。
    3. 根目录 `sw.js`（在 `index.html` 与 `noname/index.html` 均已注册）仅对 `images/` 和 `noname/fonts/` 做永久 Cache-First 本地缓存（打破 GitHub Pages 10 分钟缓存上限，不拦截 HTML/JS/CSS/MD 确保更新实时生效），并在 `pluto-xzc.github.io` 下对首次拉取图片启用国内边缘镜像 `cdn.jsdmirror.com` 1 秒先发 + 自动并行回源竞速。
    4. 根目录 `.nojekyll` + `index.html` 相对路径改写确保仓库在 Cloudflare Pages（根路径 `/`）与 GitHub Pages（子路径 `/Walking-in-the-Realm-of-Mystery/`）双站完全兼容。
- **Cloudflare Pages 限制**：仓库内禁止出现带下划线/点前缀目录（如 `_virtual`、`.pnpm`、`node_modules`），否则 Cloudflare Pages 会拒绝部署或 404。

---

## 6. 本地 Windows 开发与验证环境

- **Node.js (v24.16.0)**：`C:\Users\siniang\AppData\Local\Programs\Tuanjie Cowork\cli\bin\win32-x64\node.exe`
- **无头 Edge**：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`（Windows 下启动远程调试端口需 `BypassSandbox: true` + `--headless=new --no-sandbox --disable-gpu --no-proxy-server`）
- **Git 提交与推送**：
  - 沙箱内写 `.git/index.lock` 会报 Permission denied，先常规尝试，失败后用相同 `toolSummary` + `BypassSandbox: true` 重试。
  - 推送 GitHub 需代理：`git -c http.proxy=http://127.0.0.1:7897 push origin main`（`BypassSandbox: true`）。

---

## 7. 武将实装进度总览（共 214 名）

- **已实装（149 / 214；1 名暂隐：`xymy_c129` 黄泉 `3/3` 待补全“残梦”文字牌池；「再探泰拉」「梦想协奏」「初行塔卫」「世界计划」「冠位指定」「空匣之庭」全收官，「星际开拓」31/32 收官！）**：
  - [x] **再探泰拉 · 赞歌圣咏**（4 人，`noname/character/skills/terra_hymn.js`）：`xymy_c001` 埃拉托、`xymy_c002` 帕拉斯、`xymy_c003` 火神、`xymy_c004` 断罪者
  - [x] **再探泰拉 · 凛冬无休 + 圣约铸城 + 密林悍将**（5 人，`noname/character/skills/terra_winter_covenant_jungle.js`）：`xymy_c005` 折桠、`xymy_c006` 莫斯提马、`xymy_c007` 送葬人、`xymy_c008` 燧石、`xymy_c009` 百炼嘉维尔
  - [x] **再探泰拉 · 新星科创**（5 人，`noname/character/skills/terra_nova.js`）：`xymy_c010` 布丁、`xymy_c011` 松果、`xymy_c012` 卡夫卡、`xymy_c013` 豆苗、`xymy_c014` 罗宾
  - [x] **再探泰拉 · 极寒山脉**（4 人，`noname/character/skills/terra_kjerag.js`）：`xymy_c015` 凛御银灰、`xymy_c016` 极光、`xymy_c017` 初雪、`xymy_c018` 锏
  - [x] **再探泰拉 · 连绵战火 + PRTS + 独行之人**（8 人，`noname/character/skills/terra_war_prts_lone.js`）：`xymy_c019` 伊内丝、`xymy_c020` 隐德来希、`xymy_c021` 普瑞赛斯、`xymy_c022` 杜卡雷、`xymy_c023` 奎隆，摩诃萨埵权化、`xymy_c024` 奎萨图什塔、`xymy_c025` 特雷西斯、`xymy_c026` 安多恩
  - [x] **再探泰拉 · 深海猎人 + 新城旧法 + 异乡来客**（13 人全员完成，`noname/character/skills/terra_abyss_siracusa_crossover.js` + `cross_fgo_p3_end.js`）：`xymy_c027` 斯卡蒂、`xymy_c028` 缄默德克萨斯、`xymy_c029` 子月、`xymy_c030` 弑君者、`xymy_c031` 结城理（三形态改版回归）、`xymy_c032` 闪击、`xymy_c033` 双月、`xymy_c034` 艾拉、`xymy_c035` 泰拉大陆调查团、`xymy_c036` 火龙S黑角、`xymy_c037` 麒麟R夜刀、`xymy_c038` 战车、`xymy_c039` 灰烬
  - [x] **再探泰拉 · 恒明灯塔 + 无垠花园 + 虹灯闪烁**（6 人，`noname/character/skills/terra_iberia_sami_higashi.js`）：`xymy_c040` 棘刺、`xymy_c041` 海沫、`xymy_c042` 深靛、`xymy_c043` 提丰、`xymy_c044` 松桐、`xymy_c045` 嵯峨
  - [x] **再探泰拉 · 炎律灼灼**（9 人，`noname/character/skills/terra_yan.js`）：`xymy_c046` 左乐、`xymy_c047` 孑、`xymy_c048` 仇白、`xymy_c049` 惊蛰、`xymy_c050` 阿、`xymy_c051` 录武官、`xymy_c052` 老鲤、`xymy_c053` 林、`xymy_c054` 赤刃明霄陈
  - [x] **再探泰拉 · 无冕皇室 + 靡靡之音**（8 人，`noname/character/skills/terra_victoria_leithanien.js`）：`xymy_c055` 铅踝、`xymy_c056` 维娜·维多利亚、`xymy_c057` 死芒、`xymy_c058` 苇草、`xymy_c059` 戴菲恩、`xymy_c060` 海蒂、`xymy_c061` 折光、`xymy_c062` 止颂
  - [x] **再探泰拉 · 无休航行**（22 人，`noname/character/skills/terra_voyage_1.js` + `terra_voyage_2.js`）：`xymy_c063` 凯尔希、`xymy_c064` 伊芙利特、`xymy_c065` 妮芙、`xymy_c066` 逻各斯、`xymy_c067` 维什戴尔、`xymy_c068` 桃金娘、`xymy_c069` 九色鹿、`xymy_c070` 尤里卡、`xymy_c071` 阿斯卡纶、`xymy_c072` Mon3tr、`xymy_c073` 巫恋、`xymy_c074` 泥岩、`xymy_c075` 史尔特尔、`xymy_c076` 守林人、`xymy_c077` 魔王、`xymy_c078` 特克诺、`xymy_c079` 地灵、`xymy_c080` 卡达、`xymy_c081` 格雷伊、`xymy_c082` 电弧、`xymy_c083` 烛煌、`xymy_c084` 异客
  - [x] **再探泰拉 · 骑士之志 + 十二惊惶**（10 人，再探泰拉收官，`noname/character/skills/terra_knights_sui.js`）：`xymy_c085` 玛恩纳、`xymy_c086` 焰尾、`xymy_c087` 耀骑士临光、`xymy_c088` 朔、`xymy_c089` 望、`xymy_c090` 令、`xymy_c091` 黍、`xymy_c092` 年、`xymy_c093` 夕、`xymy_c094` 余
  - [x] **梦想协奏（Roselia + MyGo!!!!! + Ave Mujica + Fairy Bouquet）**（12 人全员完成，`noname/character/skills/dream_roselia_mygo.js` + `dream_mujica_fairy.js` + `cross_fgo_p3_end.js`）：`xymy_c095` 今井莉莎、`xymy_c096` 白金磷子、`xymy_c097` 凑友希那、`xymy_c098` 冰川纱夜、`xymy_c099` 宇川田亚子、`xymy_c100` 高松灯、`xymy_c101` 三角初华（改版回归）、`xymy_c102` 丰川祥子、`xymy_c103` 若叶睦、`xymy_c104` 佑天寺若麦、`xymy_c105` 八幡海铃、`xymy_c106` 薇欧拉
  - [x] **初行塔卫 + 世界计划 + 冠位指定**（4 人全员完成，`noname/character/skills/cross_fgo_p3_end.js`）：`xymy_c107` 萤石、`xymy_c108` 宵崎奏、`xymy_c109` 久远寺有珠、`xymy_c110` 理查一世
  - [x] **星际开拓 · 孤寒行星 + 宇宙之客 + 星核猎手**（12 人，`noname/character/skills/hsr_belobog_space_hunters.js`）：`xymy_c111` 佩拉、`xymy_c112` 杰帕德、`xymy_c113` 娜塔莎、`xymy_c114` 卢卡、`xymy_c115` 希儿、`xymy_c116` 桑博、`xymy_c117` 阮·梅、`xymy_c118` 黑塔、`xymy_c119` 大黑塔、`xymy_c120` 流萤、`xymy_c121` 刃、`xymy_c122` 银狼
  - [x] **星际开拓 · 翁法罗斯 + 匹诺康尼 + 假面愚者 + 长行旅客 + 星际公司**（10 人实装 + 1 人暂隐，`noname/character/skills/hsr_penacony_travelers_ipc.js`）：`xymy_c123` 阿格莱雅、`xymy_c124` 星期日、`xymy_c125` 乱破、`xymy_c126` 知更鸟、`xymy_c127` 花火、`xymy_c128` 波提欧、`xymy_c130` 银枝、`xymy_c131` 真理医生、`xymy_c132` 翡翠、`xymy_c133` 砂金（`xymy_c129` 黄泉 `3/3` 暂隐待补“残梦”牌池）
  - [x] **星际开拓 · 曜青仙舟 + 罗浮仙舟**（9 人，`noname/character/skills/hsr_xianzhou.js`）：`xymy_c134` 貊泽（已修正原错别字“貘泽”）、`xymy_c135` 飞霄、`xymy_c136` 素裳、`xymy_c137` 驭空、`xymy_c138` 寒鸦、`xymy_c139` 桂乃芬、`xymy_c140` 停云、`xymy_c141` 青雀、`xymy_c142` 藿藿
  - [x] **空匣之庭（格黑娜 + 阿里乌斯 + 千年 + 圣三一）**（8 人全员完成，`noname/character/skills/blue_archive.js`）：`xymy_c143` 枣伊吕波、`xymy_c144` 锭前纱织、`xymy_c145` 花冈柚子、`xymy_c146` 生盐诺亚、`xymy_c147` 伊洛玛丽、`xymy_c148` 柚鸟夏、`xymy_c149` 下江小春、`xymy_c150` 古关忧
- **下一批待读图**：
  - [ ] **东方轶闻 + 暗影诗篇 + 异邦旅人**（14 人：`xymy_c151` 芙兰朵露、`xymy_c152` 桃乐丝、`xymy_c153` 芭芭萝丝、`xymy_c154` 克里萨尔、`xymy_c155` 相枛津、`xymy_c156` 璐米欧儿、`xymy_c157` 法露特&米莉亚姆、`xymy_c158` 菲琳、`xymy_c159` 迪卢克、`xymy_c160` 烟绯、`xymy_c161` 钟离、`xymy_c162` 珊瑚宫心海、`xymy_c163` 枫原万叶、`xymy_c164` 克洛琳德）
- **待实装**：其余 65 名武将（含暂隐 `xymy_c129` 黄泉，按 `_sidebar.md` 顺序分批推进）。
