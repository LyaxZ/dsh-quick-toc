window.__ModuleLoader__.load({
  id: "dsh-quick-toc",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    let react = require("react");
    let react_jsx_runtime = require("react/jsx-runtime");
    let react_dom = require("react-dom"); // createPortal -> panel stays a top-level overlay (highest pointer priority)
    // Recent DSH (0.1.5-rc.1): the old @deepseek-ai/dsh-client-runtime package is gone.
    // Runtime hooks (useChat etc.) now arrive as session-scope slot props —
    // no runtime package to require here anymore.

    // ---------- constants ----------
    var PANEL_WIDTH = 288;
    // ---------- layers ----------
    // This plugin floats over the conversation, so it belongs in the ONE free band
    // of the stacking order: above the app's own content, below everything that
    // claims to be an overlay. Outranking other overlays is not a neutral choice —
    // the previous flat z 500 painted the handles and the panel over other plugins'
    // dialogs, and anything sitting on a dialog's close button makes that dialog
    // impossible to dismiss.
    //
    // Measured neighbours (dsh-web-frontend/dist CSS plus every @deepseek-ai
    // dsh-client-ui-* bundle and the installed plugins — values, not guesses):
    //    0-6    trajectory view internals
    //    7-10   conversation: sticky composer seat 7, transcript width grips 8
    //           ([data-width-handle], width cap 40px, visible only on hover),
    //           composer with a trigger menu 9, workspace row 10
    //    11     layout frame
    //    20     layout overlay layer (pointer-events:none, holds floating chrome)
    //    25     dsh-better-sidebar panel host (its panels live inside it)
    //    30     dsh-client-ui-cordis panel
    //    40/60  right sidebar fullscreen panel / float host
    //    100    menus and popovers (six packages)
    //    200    dsh-context modal mask + card (.lc-modal-backdrop, .lc-ov-backdrop)
    //    1000   DSH modals (settings, image viewer)
    //    1100   tooltips and the app's top overlays
    // So the whole band from 12 to 18 is free, and it is exactly where a reading
    // aid belongs: above the transcript (including the width grips, which would
    // otherwise take the pointer over our left edge) and below everything that is
    // an overlay, the app's own floating chrome included.
    var Z_HANDLE = 12; // the two edge handles
    var Z_PANEL = 14;  // the docked panel
    var Z_SHEET = 16;  // the curtain, which replaces the docked panel while it is up
    var Z_HOVER = 18;  // hover preview card: above both, still inside the free band
    // Corner radius of the two surfaces. One number each so the panel, its glass
    // twin and its shadow twin can never disagree, and so the curtain's bottom
    // pair stays in step with the panel's rounded shape.
    var RADIUS_PANEL = 18;
    var RADIUS_SHEET = 18;
    // A narrow conversation column has no room for a handle floating over the text: below
    // NARROW_CONV_W the collapsed-panel handle slides back into the divider (its usual
    // motion) while the droplet above the conversation stays as the way in. Nothing opens
    // by itself — a resize never overrides the reader's own choice of surface.
    var NARROW_CONV_W = 760;
    var Z_ERROR = 32;  // crash banner: above our layers and the app's chrome, below
                       // DSH's popovers (100) and modals (1000)
    var EASE = "cubic-bezier(0.22, 0.9, 0.3, 1)"; // smooth non-linear slide
    // How long the docked panel takes to get out of the curtain's way. It is the
    // panel's own collapse duration (0.28s) plus a hair, so the curtain's drop only
    // starts once the panel has actually finished travelling.
    var PANEL_TUCK_MS = 300;
    // How long a collapse keeps the edge it started from (see the geometry block): the
    // panel's collapse takes 0.28s, and the host can re-measure the conversation area at
    // any point while it runs, so the freeze outlives the motion by a frame or two.
    var COLLAPSE_HOLD_MS = 420;
    // how long the long-list virtualization stays held back after a surface
    // (docked panel / curtain) starts animating: the open slide runs 0.6s and the
    // curtain's drop 0.46s, so 780ms covers both with margin
    var VIRT_HOLD_MS = 780;
    // The row-end control ("jump to the end of this section") lives in the last 24px
    // of a row (a 20px button inset 4px). Every box a row can paint — the hover
    // highlight, a group header's hover label, the right-aligned context text — stops
    // END_ZONE from the row's right edge, so such a box can never touch the round
    // backdrop the button paints on hover, let alone overlap it: the reader saw the
    // two "fight" on long group headers, the label's box running right up to the
    // circle.
    var END_ZONE = 32;
    // The bookmark ribbon's gutter at the left of every outline row. Reserved ALWAYS
    // (whether or not anything is bookmarked) so that bookmarking a row never shifts
    // the text: a ribbon that appeared by pushing content sideways would make the
    // whole list twitch every time something is saved.
    //
    // 16px wide on purpose: at 9px the notch ate most of the shape and the ribbon read
    // as a left-pointing arrow. At 16px the flat body dominates and the cut edge reads
    // as a bookmark tab.
    var MARK_W = 16;
    var MARK_INSET = 20;
    // How long the collapsed edge handle takes to slip back into the edge when it is
    // the thing that was clicked. The panel's own slide waits exactly this long, so the
    // two motions are sequential instead of crossing over.
    var EDGE_OUT_MS = 170;
    // Same idea for the curtain handle: it is pressed flat and held for a beat before it
    // leaves the tree, otherwise the flatten had no frame to play on (the curtain used
    // to open and unmount it in the same commit). It covers the whole 200ms press — the
    // press is deliberately slow-then-fast (see the element), so the curtain must not
    // start before it has finished.
    var DROP_OUT_MS = 220;
    // Width of the curtain's search column: it is pushed in from the right edge and
    // pushes the outline left by exactly this much while a search is up.
    var SHEET_SEARCH_W = 360;

    // ---------- UI strings ----------
    // Every string the panel renders goes through T(). 0.5.0 ships the Chinese
    // column only — the visible text is byte-identical to 0.4.1 — so 0.6.0 can
    // add English (or feed the same keys into the host locale table) without
    // hunting for hard-coded literals a second time.
    var DICTS = {
      zh: {
        "panel.title": "对话大纲",
        "error.panel": "dsh-quick-toc 面板出错: ",
        "handle.dragY": "按住拖动调整位置",
        "handle.dockLeft": "移到左侧",
        "handle.dockRight": "移到右侧",
        "handle.collapse": "收起",
        "handle.expand": "展开大纲",
        "a11y.list": "大纲列表：上下键移动，回车跳转，Esc 收起面板",
        "a11y.hits": "第 {n} 个命中，共 {total} 个",
        "a11y.results": "共 {n} 条结果",
        "a11y.loading": "正在检索",
        "a11y.crossEmpty": "没有结果",
        "sheet.openHandle": "展开幕布：全宽大纲从顶部落下",
        "sheet.close": "收起幕布",
        "sheet.noDrag": "幕布铺满对话区，不能拖动尺寸或位置",
        "settings.open": "打开插件设置",
        "settings.missing": "当前部署没有给本插件提供设置页面。",
        "levels.show": "显示 H",
        "levels.hide": "隐藏 H",
        "search.open": "搜索标题",
        "search.word": "搜索",
        "search.tail": "，回车定位…",
        "search.scope.title": "标题",
        "search.scope.prompts": "提问",
        "search.scope.full": "全文",
        "search.scope.cross": "会话",
        "search.scope.tipTitle": "当前：仅搜索标题。点击切换为只看提问",
        "search.scope.tipPrompts": "当前：只看提问（搜索只覆盖你的提问，搜索框留空即为提问列表）。点击切换为全文搜索",
        "search.scope.tipFull": "当前：全文搜索。点击切换为跨会话检索",
        "search.scope.tipCross": "当前：跨会话检索（用宿主的全文索引搜所有会话的消息正文）。点击回到仅搜索标题",
        "search.cross.loading": "检索中…",
        "search.cross.empty": "其他会话里没有匹配",
        "search.cross.error": "检索失败：",
        "search.cross.unavailable": "宿主没有提供跨会话检索接口",
        "search.cross.disabled": "宿主没开启会话全文索引（session-query 的 openAt 被设成 never），跨会话检索暂时用不了",
        "search.cross.more": "宿主一次最多返回 20 条，可能还有更多",
        "search.cross.note": "跨会话检索走宿主的全文索引，只搜消息正文，模糊开关对它不生效",
        "search.cross.hidden": "另有 {n} 条命中属于已归档、子会话或当前不在列表里的会话，已略过（这些会话现在打不开）",
        "search.cross.goneHit": "这条命中所在的会话现在打不开（已归档或不在会话列表里），已跳过",
        "search.cross.switched": "已切换到该会话，同关键词已开始在本会话内查找",
        "search.cross.noSpot": "该会话已打开，但这处位置还没加载，没能跳过去；可用搜索框继续查找",
        "search.fuzzy": "模糊",
        "search.fuzzy.tipOn": "模糊匹配已开启：允许关键字中间夹少量其他文字，命中更多",
        "search.fuzzy.tipOff": "模糊匹配已关闭：只匹配连续的文字。点击开启",
        "search.empty": "没有匹配",
        "search.history": "最近搜索",
        "search.history.clear": "清空",
        "search.hintMore": "向上滚动可加载更早的消息",
        "search.hintOldest": "已经是最早的消息",
        "hint.autoOff": "上面还有更早的历史（自动加载已关闭，点「未加载」的条目才会加载）",
        "hint.bottom": "已经到底了",
        "outline.empty": "这个会话还没有可跳转的标题。等对话里出现 Markdown 标题，这里就会列出来。",
        "outline.bottom": "回到底部",
        "outline.backToMine": "回到我滚到的位置",
        "turn.jumpReply": "跳转到该回合的模型回答开头",
        "row.end": "跳到本节末尾",
        "turn.jumpTurn": "跳转到该回合开头",
        "turn.unloaded": "未加载",
        "turn.loadTip": "点击加载这个回合并跳转过去",
        "turn.noMoreHistory": "宿主说这个会话没有更早的历史可翻了（它的翻页窗口已到开头），这一回合加载不出来",
        "turn.loading": "正在加载更早的历史记录…",
        "turn.farLoad": "这一轮还在更早的历史里（约 {n} 轮之前）。一次加载这么长的历史可能会很慢甚至卡住；再点一次仍要尝试跳转",
        "turn.loadFailed": "这个回合没能加载出来（这段历史可能已经不在会话日志里）",
        "turn.failed": "请求失败",
        "turn.jumpFailed": "跳转到该回合的报错位置",
        "time.yesterday": "昨天",
        "time.beforeYesterday": "前天",
        "preview.truncated": "预览由宿主提供，可能被截断",
        "preview.pin": "钉住预览",
        "preview.unpin": "取消钉住",
        "marks.tip.only": "只看书签（{n}）",
        "marks.tip.all": "显示全部大纲（书签 {n}）",
        "marks.empty": "还没有书签。右键任意条目，选「加入书签」即可。",
        "marks.title": "书签",
        "marks.tip.col": "书签栏（{n}）",
        "menu.goto": "跳到这一节",
        "menu.mark": "加入书签",
        "menu.unmark": "移出书签",
        "menu.copyTitle": "复制标题",
        "menu.copied": "已复制",
        "menu.copySection": "复制本节大纲",
        "menu.pin": "钉住预览",
        "menu.unpin": "取消钉住",
        "menu.end": "跳到本节末尾",
        "resize.w": "拖拽调整宽度",
        "resize.h": "拖拽调整高度",
        "resize.wh": "拖拽同时调整宽高",
        "settings.desc": "对话大纲面板的语言与显示偏好，保存在 DSH 的设置里。",
        "settings.language": "语言",
        "settings.language.tip": "「跟随宿主」使用 DSH 当前的语言",
        "settings.lang.auto": "跟随宿主",
        "settings.lang.zh": "中文",
        "settings.lang.en": "English",
        "settings.dock": "默认停靠边缘",
        "settings.dock.left": "左侧",
        "settings.dock.right": "右侧",
        "settings.surface": "视图",
        "settings.surface.both": "面板 + 幕布",
        "settings.surface.panel": "仅面板",
        "settings.surface.curtain": "仅幕布",
        "settings.scrollbar": "位置指示",
        "settings.scrollbar.bar": "竖条",
        "settings.scrollbar.band": "淡框",
        "settings.levels": "显示的标题层级",
        "settings.density": "大纲密度",
        "settings.density.comfy": "标准",
        "settings.density.compact": "紧凑",
        "sheet.resize": "拖动调整幕布高度",
        "settings.glass": "半透明界面",
        "settings.glass.autoOff": "已根据当前设备的帧率自动关闭，可手动重新开启。",
        "settings.glass.tip": "开启后幕布会模糊它后面的对话，面板也能透出背景；关闭则改为不透明。设备性能不足时会自动关闭。",
        "settings.glassStrength": "通透度",
        "settings.glassStrength.tip": "数值越大越透。面板与幕布一起调整，面板会比幕布更实一些。",
        "settings.accent": "主题色",
        "settings.accent.blue": "蓝色",
        "settings.accent.red": "红色",
        "settings.accent.yellow": "黄色",
        "settings.accent.green": "绿色",
        "settings.accent.purple": "紫色",
        "settings.accent.pink": "粉色",
        "settings.zoom": "面板缩放",
        "settings.zoom.tip": "文字、图标与按钮按比例缩放，面板本身的尺寸不变",
        "settings.sheetZoom": "幕布缩放",
        "settings.sheetZoom.tip": "幕布里的文字、图标与按钮按比例缩放，幕布本身的尺寸不变",
        "settings.handle": "把手位置",
        "settings.handle.tip": "收起面板后，边缘把手在对话区里的上下位置（0% 最下、100% 最上）",
        "settings.on": "开启",
        "settings.off": "关闭",
        "settings.fuzzy": "模糊搜索",
        "settings.hover": "悬停预览卡片",
        "settings.remember": "记住阅读位置",
        "settings.debug": "在控制台打印诊断日志",
        "settings.debug.tip": "开启后控制台会打印一行挂载诊断（宿主能力与跳转加载器状态）",
        "settings.overridden": "已自定义",
        "settings.resetField": "重置",
        "settings.readOnly": "当前页面无法写入 DSH 设置，面板暂时使用本浏览器保存的偏好。"
      },
      en: {
        "panel.title": "Conversation Outline",
        "error.panel": "dsh-quick-toc panel error: ",
        "handle.dragY": "Drag to move the panel",
        "handle.dockLeft": "Move to the left",
        "handle.dockRight": "Move to the right",
        "handle.collapse": "Collapse",
        "handle.expand": "Expand the outline",
        "a11y.list": "Outline list: arrow keys move, Enter jumps, Esc collapses the panel",
        "a11y.hits": "Match {n} of {total}",
        "a11y.results": "{n} result(s)",
        "a11y.loading": "Searching",
        "a11y.crossEmpty": "No results",
        "sheet.openHandle": "Open the curtain: a full-width outline drops from the top",
        "sheet.close": "Close the sheet",
        "sheet.noDrag": "The sheet spans the conversation area, so it cannot be dragged or resized",
        "settings.open": "Open the plugin settings",
        "settings.missing": "This deployment exposes no settings screen for the plugin.",
        "levels.show": "Show H",
        "levels.hide": "Hide H",
        "search.open": "Search headings",
        "search.word": "Search",
        "search.tail": ", Enter to jump…",
        "search.scope.title": "Title",
        "search.scope.prompts": "Prompts",
        "search.scope.full": "Full text",
        "search.scope.cross": "Session",
        "search.scope.tipTitle": "Titles only. Click for prompts only",
        "search.scope.tipPrompts": "Prompts only: the search covers your own questions, and an empty box lists them. Click for full-text search",
        "search.scope.tipFull": "Full text. Click for cross-session search",
        "search.scope.tipCross": "Cross-session search (the host's full-text index over every session's message text). Click to go back to titles only",
        "search.cross.loading": "Searching…",
        "search.cross.empty": "No matches in other sessions",
        "search.cross.error": "Search failed: ",
        "search.cross.unavailable": "The host does not expose cross-session search",
        "search.cross.disabled": "This deployment keeps the host's full-text session index off (session-query openAt: never), so cross-session search is unavailable",
        "search.cross.more": "The host returns at most 20 results; more may exist",
        "search.cross.note": "Cross-session search reads the host's full-text index over message text; the fuzzy switch does not apply",
        "search.cross.hidden": "Also skipped {n} hit(s) from archived, subagent or unlisted sessions — they cannot be opened",
        "search.cross.goneHit": "That hit's session cannot be opened right now (archived or not in the session list); skipped",
        "search.cross.switched": "Switched to that session and started the same keyword search here",
        "search.cross.noSpot": "The session is open, but that spot is not loaded yet — the jump was skipped; keep searching in the box",
        "search.fuzzy": "Fuzzy",
        "search.fuzzy.tipOn": "Fuzzy matching is on: a few other characters may sit between the keywords, so more matches hit",
        "search.fuzzy.tipOff": "Fuzzy matching is off: only contiguous text matches. Click to turn it on",
        "search.empty": "No matches",
        "search.history": "Recent searches",
        "search.history.clear": "Clear",
        "search.hintMore": "Scroll up to load earlier messages",
        "search.hintOldest": "This is the earliest message",
        "hint.autoOff": "There is older history above (auto-loading is off — click an unloaded row to load it)",
        "hint.bottom": "You have reached the end",
        "outline.empty": "Nothing to jump to in this conversation yet. Markdown headings will be listed here as they appear.",
        "outline.bottom": "Back to the newest entry",
        "outline.backToMine": "Back to where I scrolled to",
        "turn.jumpReply": "Jump to the start of this turn's model reply",
        "row.end": "Jump to the end of this section",
        "turn.jumpTurn": "Jump to the start of this turn",
        "turn.unloaded": "Not loaded",
        "turn.loadTip": "Click to load this turn and jump to it",
        "turn.noMoreHistory": "The host reports no earlier history left for this session (its page window is already at the start), so this turn cannot be paged in",
        "turn.loading": "Loading earlier history…",
        "turn.farLoad": "This turn sits in unloaded history (about {n} turns back). Loading that much at once can be very slow or stall the page — click again to try anyway",
        "turn.loadFailed": "That turn could not be loaded (its history may no longer be in the session log)",
        "turn.failed": "Request failed",
        "turn.jumpFailed": "Jump to this turn's error",
        // NB: "time.beforeYesterday" stays Chinese-only on purpose — English has no
        // natural word for it that beats the date, so anything older than yesterday
        // carries the numeric date. Yesterday itself reads as the word in both.
        "time.yesterday": "yesterday",
        "preview.truncated": "Preview comes from the host and may be truncated",
        "preview.pin": "Pin this preview",
        "preview.unpin": "Unpin",
        "marks.tip.only": "Show bookmarks only ({n})",
        "marks.tip.all": "Show the whole outline ({n} bookmarked)",
        "marks.empty": "No bookmarks yet. Right-click any entry and choose \u201cAdd bookmark\u201d.",
        "marks.title": "Bookmarks",
        "marks.tip.col": "Bookmarks panel ({n})",
        "menu.goto": "Jump to this section",
        "menu.mark": "Add bookmark",
        "menu.unmark": "Remove bookmark",
        "menu.copyTitle": "Copy heading",
        "menu.copied": "Copied",
        "menu.copySection": "Copy this section",
        "menu.pin": "Pin this preview",
        "menu.unpin": "Unpin this preview",
        "menu.end": "Jump to the end of this section",
        "resize.w": "Drag to resize the width",
        "resize.h": "Drag to resize the height",
        "resize.wh": "Drag to resize width and height",
        "settings.desc": "Language and display preferences for the conversation outline panel, kept in DSH's settings.",
        "settings.language": "Language",
        "settings.language.tip": "\"Follow the host\" uses whatever language DSH currently runs in",
        "settings.lang.auto": "Follow the host",
        "settings.lang.zh": "中文",
        "settings.lang.en": "English",
        "settings.dock": "Default docked edge",
        "settings.dock.left": "Left",
        "settings.dock.right": "Right",
        "settings.surface": "Views",
        "settings.surface.both": "Panel + curtain",
        "settings.surface.panel": "Panel only",
        "settings.surface.curtain": "Curtain only",
        "settings.scrollbar": "Position marker",
        "settings.scrollbar.bar": "Bar",
        "settings.scrollbar.band": "Band",
        "settings.levels": "Heading levels shown",
        "settings.density": "Outline density",
        "settings.density.comfy": "Comfy",
        "settings.density.compact": "Compact",
        "sheet.resize": "Drag to resize the curtain",
        "settings.glass": "Translucent surfaces",
        "settings.glass.autoOff": "Switched off automatically for this device's frame rate; you can turn it back on.",
        "settings.glass.tip": "The curtain blurs the conversation behind it and the panel lets the background show through; off makes both solid. Turned off automatically on a slow device.",
        "settings.glassStrength": "See-through",
        "settings.glassStrength.tip": "Higher is lighter. One setting for both surfaces; the panel always stays a little denser than the curtain.",
        "settings.accent": "Theme colour",
        "settings.accent.blue": "Blue",
        "settings.accent.red": "Red",
        "settings.accent.yellow": "Yellow",
        "settings.accent.green": "Green",
        "settings.accent.purple": "Purple",
        "settings.accent.pink": "Pink",
        "settings.zoom": "Panel scale",
        "settings.zoom.tip": "Scales the text, icons and buttons; the panel's own size is unchanged",
        "settings.sheetZoom": "Curtain scale",
        "settings.sheetZoom.tip": "Scales the curtain's text, icons and buttons; the curtain's own size is unchanged",
        "settings.handle": "Handle position",
        "settings.handle.tip": "Where the collapsed-panel handle sits vertically (0% bottom, 100% top of the conversation area)",
        "settings.on": "On",
        "settings.off": "Off",
        "settings.fuzzy": "Fuzzy search",
        "settings.hover": "Hover preview card",
        "settings.remember": "Remember the reading position",
        "settings.debug": "Print the mount diagnostic to the console",
        "settings.debug.tip": "The console then prints one mount line (host capabilities and jump-loader state)",
        "settings.overridden": "Customized",
        "settings.resetField": "Reset",
        "settings.readOnly": "This page cannot write DSH settings; the panel is using the preferences saved in this browser."
      }
    };
    // The dictionary the current render reads. `T` prefers the HOST translation for
    // the active language when one is bound (that is what makes "follow the host"
    // work and what makes a language switch in Settings live), and falls back to the
    // built-in table so the panel still speaks a language when the host has no
    // locale service. Kept as a module-level binding so the module-scope render
    // helpers (renderItem/renderResultRow/...) can localise without threading a `t`
    // argument through every call.
    var activeLang = "zh";        // resolved language: "zh" | "en"
    var langPref = "auto";        // user preference: "auto" | "zh" | "en"
    var hostTranslate = null;     // (key) => string | undefined, bound by apply()
    var builtinDict = function () { return DICTS[activeLang] || DICTS.zh; };
    // The English table is complete except for the two Chinese-only relative days (see
    // the note in it), so the Chinese table is the last stop before the key itself —
    // a raw key like "turn.unloaded" must never reach the screen.
    function T(key) {
      if (langPref === "auto" && typeof hostTranslate === "function") {
        var viaHost = hostTranslate(key);
        if (typeof viaHost === "string" && viaHost !== "") return viaHost;
      }
      var s = builtinDict()[key];
      if (s === undefined && activeLang !== "zh") s = DICTS.zh[key];
      return s === undefined ? key : s;
    }
    // Same lookup, with `{name}` placeholders filled in. Kept separate from T so the
    // host-locale path (which returns a plain string) still works: a translation that
    // drops a placeholder simply loses that number rather than printing the braces.
    function Tp(key, params) {
      var s = T(key);
      if (typeof s !== "string" || params === undefined || params === null) return s;
      return s.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
      });
    }
    // The host reports the language it resolved for us; `auto` follows it, an explicit
    // preference wins, and an unknown host language falls back to Chinese.
    function setLanguage(pref, hostLang) {
      langPref = pref === "zh" || pref === "en" ? pref : "auto";
      activeLang = langPref === "auto" ? (hostLang === "en" ? "en" : "zh") : langPref;
      return activeLang;
    }
    // Which language the HOST is running in. The bound translate function is the only
    // signal a plugin gets, so it is probed with one key whose two translations differ
    // (both are registered below, so the answer is exact rather than a guess).
    function hostLanguage() {
      if (typeof hostTranslate !== "function") return null;
      try {
        return hostTranslate("panel.title") === DICTS.en["panel.title"] ? "en" : "zh";
      } catch (e) {
        return null;
      }
    }

    // ---------- preferences ----------
    // ONE module-level home for the panel's preferences, shared by the panel and by
    // the plugin-configuration card, so a change on either side is live on the other.
    //
    // Two layers sit behind it. The Host settings document (the namespace the host
    // half registers) is authoritative on a loopback page — that is what the card in
    // Settings → Plugins → Plugin configuration edits, and what follows the account
    // across browsers. localStorage is the mirror this browser falls back to: DSH
    // marks settings read-only on a non-loopback page, and there the panel keeps
    // working exactly as 0.5.x did. Position and size (y/w/h) are local-only on
    // purpose — they describe THIS screen, not the account.
    var NAMESPACE = "dsh-quick-toc";
    // Fields backed by the Host settings document; everything else is localStorage.
    var HOST_FIELDS = { dock: 1, surface: 1, scrollbar: 1, lang: 1, levels: 1, density: 1, accent: 1, glass: 1, glassStrength: 1, sheetHeight: 1, zoom: 1, sheetZoom: 1, handle: 1, fuzzy: 1, hover: 1, debug: 1, remember: 1, autoLoad: 1 };
    // The schema defaults (mirrored here for the card's per-field reset and for the
    // one-time import of a 0.5.x install's stored values).
    var DEFAULTS = {
      dock: "left", surface: "both", scrollbar: "bar", y: 0, w: 0, h: 0,
      // "share" of see-through: 0 = nearly solid, 100 = the lightest material
      levels: [1, 2, 3, 4, 5, 6], density: "comfy", accent: "blue",
      glass: true, glassStrength: 60, sheetHeight: 1,
      zoom: 1, sheetZoom: 1, handle: 0.5,
      fuzzy: false, hover: true, lang: "auto", debug: false,
      remember: true, autoLoad: true
    };
    var PREF_KEYS = {
      dock: "dsh-quick-toc.dock.v2",
      y: "dsh-quick-toc.panelY.v1",
      w: "dsh-quick-toc.panelW.v1",
      h: "dsh-quick-toc.panelH.v1",
      levels: "dsh-quick-toc.levels.v1",
      density: "dsh-quick-toc.density.v1",
      accent: "dsh-quick-toc.accent.v1",
      glass: "dsh-quick-toc.glass.v1",
      glassStrength: "dsh-quick-toc.glassStrength.v1",
      sheetHeight: "dsh-quick-toc.sheetHeight.v1",
      zoom: "dsh-quick-toc.zoom.v1",
      sheetZoom: "dsh-quick-toc.sheetZoom.v1",
      handle: "dsh-quick-toc.handle.v1",
      fuzzy: "dsh-quick-toc.fuzzy.v1",
      hover: "dsh-quick-toc.hover.v1",
      lang: "dsh-quick-toc.lang.v1",
      remember: "dsh-quick-toc.remember.v1",
      autoLoad: "dsh-quick-toc.autoLoad.v1",
      debug: "dsh-quick-toc.debug"
    };
    // Theme colours for every "selected / active / current" surface. Blue is the
    // null entry: today's exact values (host brand text + fixed fills), so the
    // default reproduces the current look pixel for pixel. The rest pair a fill
    // triplet with a solid that stays legible on both light and dark surfaces
    // (the dot shows the vivid hue; the solid is the readable one).
    var ACCENTS = {
      // Every option is SELF-CONTAINED, blue included. Blue used to borrow the host's
      // `--dsw-alias-brand-primary`; in a light theme that token is near-black ink, so
      // picking "blue" painted the hierarchy guides, the search ring, the preview
      // card's bar and the pin's core BLACK. The theme colour is the plugin's own
      // decision, so it does not defer to the host's brand token at all.
      blue: { rgb: "79, 140, 255", solid: "#4F8CFF", dot: "#4f8cff" },
      red: { rgb: "245, 72, 77", solid: "#F5484D", dot: "#F5484D" },
      yellow: { rgb: "232, 162, 12", solid: "#D99300", dot: "#FFB020" },
      green: { rgb: "48, 164, 108", solid: "#2FA36B", dot: "#2FA36B" },
      purple: { rgb: "142, 78, 198", solid: "#8E4EC6", dot: "#8E4EC6" },
      pink: { rgb: "233, 61, 130", solid: "#E93D82", dot: "#E93D82" }
    };
    // self-contained on purpose: this runs in scopes where the store's own
    // hasOwn helper is not visible, so it must not borrow it (borrowing it
    // threw on every render and the error boundary ate the whole header)
    var normAccent = function (v) { return (typeof v === "string" && Object.prototype.hasOwnProperty.call(ACCENTS, v)) ? v : "blue"; };
    // 0..100 whole numbers — the "how see-through" slider
    var clampPct = function (raw, fallback) {
      return raw !== null && raw !== undefined && raw !== "" && isFinite(Number(raw))
        ? Math.min(100, Math.max(0, Math.round(Number(raw)))) : fallback;
    };
    // 0.25..1, two decimals — the curtain's own height as a share of the area
    var clampFrac = function (raw, fallback) {
      return raw !== null && raw !== undefined && raw !== "" && isFinite(Number(raw))
        ? Math.min(1, Math.max(0.25, Math.round(Number(raw) * 100) / 100)) : fallback;
    };
    // The three theme-dependent rules of the once-injected stylesheet, rebuilt
    // whenever the theme colour changes. A later style element wins over the
    // injected base, which keeps today's values as its fallback.
    var accentCssText = function (id) {
      var t = ACCENTS[normAccent(id)] || ACCENTS.blue;
      var solid = t.solid || "#4F8CFF";
      return ".dqt-nav{box-shadow:inset 0 0 0 1px " + solid + ";background:rgba(" + t.rgb + ",0.10)}"
        + ".dqt-phead:focus-visible{outline-color:" + solid + "}"
        + ".dqt-slider{accent-color:" + solid + "}"
        // the search pill takes the theme colour the moment the caret is in it, so the
        // box and the hit marks below it agree on which search is running
        + ".dqt-search-pill:focus-within{background:rgba(" + t.rgb + ",0.12);box-shadow:inset 0 0 0 1px " + solid + "}";
    };
    var applyAccentCss = function (id) {
      if (typeof document === "undefined") return;
      var el = document.getElementById("dsh-quick-toc-accent");
      if (!el) {
        el = document.createElement("style");
        el.id = "dsh-quick-toc-accent";
        document.head.appendChild(el);
      }
      el.textContent = accentCssText(id);
    };
    // Since DSH 0.3 the chat draws its own turn navigation: a 28px lane of one mark
    // per turn along the LEFT edge of the transcript (a <nav> whose marks are
    // buttons carrying `data-index`). It duplicates this panel's ruler and sits
    // exactly where a collapsed panel's handle hangs, so while the docked panel
    // exists it is hidden. With the panel switched off ("curtain only") the
    // official lane is the reader's only turn map, so it stays.
    //
    // The selector goes through `button[data-index]` and `:has()` because the
    // element's classes are content-hashed per build and its aria-label is
    // localised — neither is stable enough to match.
    // The marks are virtualised: for the first moments after a session opens the nav is
// an EMPTY 28px rail, so the :has() clause alone lets it flash before the first mark
// lands. The two label clauses cover the shipped zh/en UI from the first paint; the
// :has() clause is what keeps working for every other locale and every future build.
var NAV_HIDE_CSS = "nav[aria-label=\"Turn navigation\"],nav[aria-label=\"\u8f6e\u6b21\u5bfc\u822a\"],nav:has(button[data-index]){display:none!important}";
    var applyNavCss = function (hide) {
      if (typeof document === "undefined") return;
      var el = document.getElementById("dsh-quick-toc-nav");
      if (!hide) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
        return;
      }
      if (!el) {
        el = document.createElement("style");
        el.id = "dsh-quick-toc-nav";
        document.head.appendChild(el);
      }
      el.textContent = NAV_HIDE_CSS;
    };
    // A caller-owned palette for one render: blue shares the module palette
    // object itself (default path: zero behaviour change, same identity), any
    // other choice merges the same keys with its own triplet.
    var themeC = function (id) {
      var key = normAccent(id);
      if (key === "blue") return C;
      var t = ACCENTS[key];
      var out = {};
      for (var k in C) if (Object.prototype.hasOwnProperty.call(C, k)) out[k] = C[k];
      out.accent = t.solid;
      out.accentRgb = t.rgb;
      out.chip = "rgba(" + t.rgb + ", 0.18)";
      out.groupTint = "rgba(" + t.rgb + ", 0.10)";
      out.groupEdge = "rgba(" + t.rgb + ", 0.85)";
      out.groupEdgeSoft = "rgba(" + t.rgb + ", 0.35)";
      return out;
    };
    // How see-through the material is, from the reader's 0..100 preference.
    // One slider drives both surfaces, each with its own range: the panel is read
    // from, so it stays denser; the curtain is transient, so it goes lighter.
    var glassPct = function (strength, forSheet) {
      var s = Math.min(100, Math.max(0, Number(strength)));
      if (!isFinite(s)) s = 60;
      // lighter base than before: the panel has to look see-through again, and
      // the card uses the same scale so the two always match
      // panel/card 50 % and curtain 36 % at the default see-through of 60 — the
      // densities the reader picked by eye
      var pct = forSheet ? (62 - s * 0.433) : (62 - s * 0.2);
      return Math.round(Math.min(96, Math.max(24, pct)));
    };
    // Applies the reader's glass choices to a palette, returning a fresh object.
    // With glass off (or unsupported) every surface falls back to the solid panel
    // colour, and the blur strings become undefined rather than empty.
    // A device that cannot hold the frame rate loses the blur by itself. The
    // verdict is remembered, so a slow machine pays for the probe once.
    //
    // v2: the v1 key was decided while the curtain's 0.5s ENTRANCE was being sampled,
    // and the entrance composites the blurred sheet every frame by design. Measured in
    // a sandbox profile with a clean store: the v1 verdict appeared after a curtain
    // opening and never went away, which silently removed the blur from BOTH surfaces
    // for good (the palette is shared). The material is now judged on the settled
    // surface (see the probe), and the switch is a real way back (see the card):
    // turning it on clears an automatic verdict. A new key lets a browser that already
    // carries the old one start clean.
    var AUTO_OFF_KEY = "dsh-quick-toc.glassAutoOff.v2";
    var autoGlassOff = (function () {
      try { return localStorage.getItem(AUTO_OFF_KEY) === "1"; } catch (e) { return false; }
    })();
    // The reader asking for the material again outranks a measurement made for them.
    var clearAutoGlassOff = function () {
      autoGlassOff = false;
      try { localStorage.removeItem(AUTO_OFF_KEY); } catch (e) {}
    };
    var glassC = function (base, prefs) {
      var on = !!(prefs && prefs.glass) && !autoGlassOff && GLASS_OK;
      var s = prefs && prefs.glassStrength !== undefined ? prefs.glassStrength : 60;
      var out = {};
      for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
      out.glassOn = on;
      out.glassBg = on ? "color-mix(in srgb, var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96)) " + glassPct(s, false) + "%, transparent)" : C.panelBg;
      out.sheetBg = on ? "color-mix(in srgb, var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96)) " + glassPct(s, true) + "%, transparent)" : C.panelBg;
      // The preview card is a small floating layer, so it needs a lighter mix than
      // the panel to show any blur at all at its size — at the panel's density the
      // material reads as flat white.
      out.cardBg = on
        ? "color-mix(in srgb, var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96)) " + Math.max(30, glassPct(s, false) - 12) + "%, transparent)"
        : C.panelBg;
      // Small radius on purpose: the panel is a place you read, so the material
      // should only soften the conversation, never push it toward "text smeared
      // into a blur". The curtain can go a little further — it is transient.
      // A very small radius on the panel on purpose: enough to soften the
      // conversation, not enough to destroy the sense that there IS something
      // behind it (a bigger blur made the surface read as solid). The curtain
      // sits at 10px, which is the reader's own pick.
      out.panelBlur = on ? "blur(3px) saturate(1.1)" : undefined;
      out.sheetBlur = on ? "blur(5px) saturate(1.1)" : undefined;
      return out;
    };
    // The ruler is a TAPE: every heading gets a slot at least `minGap` apart, and when
    // the slots no longer fit the track the tape is TALLER than its window and slides
    // with the scroll. This is the behaviour the reader asked for over a static map:
    // the bars have to move as the outline scrolls, and a dense stretch has to look
    // dense. A slot therefore does NOT claim the row's place in the content any more —
    // the highlight is the slice of the tape the viewport mark covers, so the bars that
    // light up always sit inside the mark and travel through it as the list scrolls.
    //   count  headings on the tape;  track  usable lane height
    //   scrollTop/view/total  the outline's viewport and content
    function rulerLayout(count, total, track, scrollTop, view, minGap) {
      var gap = count > 1 ? Math.max(minGap, track / (count - 1)) : 0;
      var tapeH = Math.max(track, Math.round((count - 1) * gap) + 10);
      var shift = Math.max(0, tapeH - track);
      var room = Math.max(1, total - view);
      var pos = Math.max(0, Math.min(1, scrollTop / room));
      var share = total > 0 ? Math.min(1, view / total) : 1;
      var markH = Math.max(28, Math.round(track * share));
      var markTop = Math.max(0, Math.min(track - markH, Math.round((track - markH) * pos)));
      var offset = shift * pos;
      var canScroll = total - view > 4;
      var ticks = [];
      for (var i = 0; i < count; i++) {
        var y = Math.round(i * gap) - offset;
        ticks.push({
          top: Math.round(i * gap),
          // a 10px box: a bar whose centre is inside the mark counts as inside it
          inView: canScroll && y >= markTop - 5 && y <= markTop + markH + 5
        });
      }
      return { ticks: ticks, gap: gap, tapeH: tapeH, shift: shift, offset: offset };
    }
    // Writing a field's schema default through the card IS its reset — a value that
    // equals the default carries no customization, so it must not pin an entry (and
    // the "customized" badge with it) into the user layer.
    var isDefaultValue = function (key, value) {
      var d = DEFAULTS[key];
      if (typeof value === "number" && typeof d === "number") return Math.round(value * 100) === Math.round(d * 100);
      if (Array.isArray(value) || Array.isArray(d)) return JSON.stringify(value) === JSON.stringify(d);
      return value === d;
    };
    // Legacy keys from the renamed plugin (dsh-dagang -> dsh-contents -> dsh-quick-toc).
    var PREF_LEGACY = {
      dock: ["dsh-contents.dock.v2", "dsh-dagang.dock.v2"],
      y: ["dsh-contents.panelY.v1", "dsh-dagang.panelY.v1"]
    };
    var OLD_MAX_LEVEL_KEY = "dsh-quick-toc.maxLevel.v1";
    var LEVELS_ALL = [1, 2, 3, 4, 5, 6];
    // ---- per-session reading position (browser-local, like panelW/H) ----------
    // One small map in localStorage: sessionId -> { turn, seq, at }. Turn numbers are
    // the stable coordinate (a node key can disappear with a re-framed log; the turn is
    // what the host's turn index and the jump loader both speak), and `seq` is the
    // turn's own start seq — the jump loader needs it to page a turn back in, so a
    // remembered position outside the loaded window can actually be restored.
    var READ_POS_KEY = "dsh-quick-toc.readPos.v1";
    var READ_POS_MAX = 200;
    // How long a remembered position stays worth resuming. "Where was I" is a
    // convenience within a working session; coming back hours later to a stale anchor
    // is how the reader ends up somewhere they did not ask for (they expect the newest
    // messages). Past this window the position is dropped and the session opens at the
    // bottom, where the live content is.
    var READ_POS_TTL_MS = 30 * 60 * 1000;
    var readPosMap = function () {
      try {
        var raw = localStorage.getItem(READ_POS_KEY);
        var parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch (e) { return {}; }
    };
    var readPos = function (sessionId) {
      if (!sessionId) return null;
      var entry = readPosMap()[sessionId];
      return entry && typeof entry.turn === "number" ? entry : null;
    };
    var writeReadPos = function (sessionId, turn, seq) {
      if (!sessionId || typeof turn !== "number") return;
      try {
        var map = readPosMap();
        map[sessionId] = typeof seq === "number" ? { turn: turn, seq: seq, at: Date.now() } : { turn: turn, at: Date.now() };
        var ids = Object.keys(map);
        if (ids.length > READ_POS_MAX) {
          ids.sort(function (a, b) { return (map[a].at || 0) - (map[b].at || 0); });
          for (var i = 0; i < ids.length - READ_POS_MAX; i++) delete map[ids[i]];
        }
        localStorage.setItem(READ_POS_KEY, JSON.stringify(map));
      } catch (e) { /* storage full or blocked: a remembered position is a convenience */ }
    };
    var clearReadPos = function (sessionId) {
      if (!sessionId) return;
      try {
        var map = readPosMap();
        if (!Object.prototype.hasOwnProperty.call(map, sessionId)) return;
        delete map[sessionId];
        localStorage.setItem(READ_POS_KEY, JSON.stringify(map));
      } catch (e) {}
    };
    // ---- bookmarks (browser-local, per session) -------------------------------
    // Same shape as the reading position and for the same reason: a node key only
    // means anything inside ONE session, so bookmarks are stored per session and
    // never travel through the host's settings document. `{ [sessionId]: [entry] }`
    // where an entry is { key, idx, title, level, at }.
    var BOOKMARK_KEY = "dsh-quick-toc.bookmarks.v1";
    var BOOKMARK_MAX = 300;
    var bookmarkMap = function () {
      try {
        var raw = localStorage.getItem(BOOKMARK_KEY);
        var parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch (e) { return {}; }
    };
    var bookmarksOf = function (sessionId) {
      if (!sessionId) return [];
      var list = bookmarkMap()[sessionId];
      return Array.isArray(list) ? list : [];
    };
    var writeBookmarks = function (sessionId, list) {
      if (!sessionId) return;
      try {
        var map = bookmarkMap();
        if (list && list.length) map[sessionId] = list;
        else delete map[sessionId];
        // trim the OLDEST sessions first, so a long-lived install cannot grow forever
        var ids = Object.keys(map);
        if (ids.length > BOOKMARK_MAX) {
          ids.sort(function (a, b) {
            var aa = (map[a][0] && map[a][0].at) || 0;
            var bb = (map[b][0] && map[b][0].at) || 0;
            return aa - bb;
          });
          for (var i = 0; i < ids.length - BOOKMARK_MAX; i++) delete map[ids[i]];
        }
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(map));
      } catch (e) { /* storage blocked: bookmarks are a convenience */ }
    };
    // ---- recent search history (browser-local, like the reading position) --
    // Most-recent-first [{q, scope}]: filled when a search is committed (Enter in
    // the box, a result click), offered back as one-tap chips while the box is
    // empty. Plain data in, plain data out — the component owns the state.
    var SEARCH_HIST_KEY = "dsh-quick-toc.searchHist.v1";
    var SEARCH_HIST_MAX = 10;
    var searchHistLoad = function () {
      try {
        var raw = localStorage.getItem(SEARCH_HIST_KEY);
        var parsed = raw ? JSON.parse(raw) : null;
        if (!Array.isArray(parsed)) return [];
        var out = [];
        for (var i = 0; i < parsed.length && out.length < SEARCH_HIST_MAX; i++) {
          var e = parsed[i];
          if (e && typeof e.q === "string" && e.q.trim() !== "") {
            out.push({
              q: e.q.slice(0, 80),
              scope: e.scope === "full" || e.scope === "cross" ? e.scope : "title"
            });
          }
        }
        return out;
      } catch (e) { return []; }
    };
    var searchHistRemember = function (list, q, scope) {
      var text = typeof q === "string" ? q.trim().slice(0, 80) : "";
      if (text === "") return Array.isArray(list) ? list : [];
      var s = scope === "full" || scope === "cross" ? scope : "title";
      var out = [{ q: text, scope: s }];
      if (Array.isArray(list)) {
        for (var i = 0; i < list.length && out.length < SEARCH_HIST_MAX; i++) {
          if (list[i] && list[i].q !== text) out.push(list[i]);
        }
      }
      try { localStorage.setItem(SEARCH_HIST_KEY, JSON.stringify(out)); } catch (e) {}
      return out;
    };
    var searchHistClear = function () {
      try { localStorage.removeItem(SEARCH_HIST_KEY); } catch (e) {}
      return [];
    };
    var prefsStore = (function () {
      var hasOwn = function (obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); };
      var read = function (key, legacy) {
        try {
          var v = localStorage.getItem(key);
          if (v !== null) return v;
          var list = legacy || [];
          for (var i = 0; i < list.length; i++) {
            var old = localStorage.getItem(list[i]);
            if (old !== null) { localStorage.setItem(key, old); return old; }
          }
        } catch (e) {}
        return null;
      };
      var parseLevelList = function (arr) {
        if (!Array.isArray(arr)) return null;
        var out = [];
        for (var i = 0; i < arr.length; i++) {
          var lv = Number(arr[i]);
          if (lv >= 1 && lv <= 6 && out.indexOf(lv) < 0) out.push(lv);
        }
        if (out.length > 0) { out.sort(); return out; }
        return null;
      };
      var parseLevels = function (raw) {
        if (raw === null) return null;
        try { return parseLevelList(JSON.parse(raw)); } catch (e) { return null; }
      };
      var loadLocal = function () {
        var rawLevels = read(PREF_KEYS.levels);
        if (rawLevels === null) {
          // pre-0.4.0 stored a single max level instead of a set
          try {
            var max = Number(read(OLD_MAX_LEVEL_KEY));
            if (isFinite(max) && max >= 1) {
              var grown = [];
              for (var lv = 1; lv <= Math.min(6, max); lv++) grown.push(lv);
              rawLevels = JSON.stringify(grown);
            }
          } catch (e) {}
        }
        var dockRaw = read(PREF_KEYS.dock, PREF_LEGACY.dock);
        var yRaw = read(PREF_KEYS.y, PREF_LEGACY.y);
        var wRaw = read(PREF_KEYS.w);
        var hRaw = read(PREF_KEYS.h);
        var langRaw = read(PREF_KEYS.lang);
        var zoomRaw = read(PREF_KEYS.zoom); // NB: absent (null) means 1 — Number(null) is 0!
        var sheetZoomRaw = read(PREF_KEYS.sheetZoom); // same trap
        var handleRaw = read(PREF_KEYS.handle); // absent (null) means 0.5 — same trap
        var clampRatio = function (raw, fallback) {
          return raw !== null && isFinite(Number(raw)) ? Math.min(1, Math.max(0, Math.round(Number(raw) * 100) / 100)) : fallback;
        };

        return {
          dock: dockRaw === "right" ? "right" : "left",
          // 0 means "the panel's own default" (see PANEL_WIDTH / auto height)
          y: yRaw !== null && isFinite(Number(yRaw)) ? Number(yRaw) : 0,
          w: wRaw !== null && isFinite(Number(wRaw)) && Number(wRaw) >= 120 ? Number(wRaw) : 0,
          h: hRaw !== null && isFinite(Number(hRaw)) && Number(hRaw) >= 60 ? Number(hRaw) : 0,
          levels: parseLevels(rawLevels) || LEVELS_ALL.slice(),
          density: read(PREF_KEYS.density) === "compact" ? "compact" : "comfy",
          accent: normAccent(read(PREF_KEYS.accent)),
          // absent means "on": the translucent look is what this version ships
          glass: read(PREF_KEYS.glass) !== "0",
          glassStrength: clampPct(read(PREF_KEYS.glassStrength), 60),
          sheetHeight: clampFrac(read(PREF_KEYS.sheetHeight), 1),
          zoom: clampRatio(zoomRaw, 1),
          sheetZoom: clampRatio(sheetZoomRaw, 1),
          handle: clampRatio(handleRaw, 0.5),
          fuzzy: read(PREF_KEYS.fuzzy) === "1",
          // absent means "on": the hover card predates this switch
          hover: read(PREF_KEYS.hover) !== "0",
          // absent means "on" too (the reader asked for this to default on)
          remember: read(PREF_KEYS.remember) !== "0",
          // and so does the history pull that follows the reader through the outline
          autoLoad: read(PREF_KEYS.autoLoad) !== "0",
          lang: langRaw === "zh" || langRaw === "en" ? langRaw : "auto",
          debug: read(PREF_KEYS.debug) === "1"
        };
      };
      var write = function (patch) {
        var map = {
          dock: function (v) { return v; },
          y: function (v) { return String(v); },
          w: function (v) { return String(v); },
          h: function (v) { return String(v); },
          levels: function (v) { return JSON.stringify(v); },
          density: function (v) { return v === "compact" ? "compact" : "comfy"; },
          accent: function (v) { return normAccent(v); },
          glass: function (v) { return v ? "1" : "0"; },
          glassStrength: function (v) { return String(v); },
          sheetHeight: function (v) { return String(v); },
          zoom: function (v) { return String(v); },
          sheetZoom: function (v) { return String(v); },
          handle: function (v) { return String(v); },
          fuzzy: function (v) { return v ? "1" : "0"; },
          hover: function (v) { return v ? "1" : "0"; },
          remember: function (v) { return v ? "1" : "0"; },
          autoLoad: function (v) { return v ? "1" : "0"; },
          lang: function (v) { return v; },
          debug: function (v) { return v ? "1" : "0"; }
        };
        for (var key in patch) {
          if (!hasOwn(patch, key) || !map[key]) continue;
          try { localStorage.setItem(PREF_KEYS[key], map[key](patch[key])); } catch (e) {}
        }
      };
      var listeners = [];
      var localValues = null;
      var hostScope = null;   // the bound client settings scope, or null
      var hostSnap = null;    // its last snapshot: {status, value, user, writable, revision}
      var values = null;
      var valuesVersion = -1;
      // The host layer arrives schema-validated, but the overlay still normalises so a
      // half-written document can never hand the panel a wrong type.
      var hostOverlay = function (snap) {
        if (!snap || snap.status !== "ready" || typeof snap.value !== "object" || snap.value === null) return null;
        var v = snap.value;
        var levels = parseLevelList(v.levels);
        var zoomNum = Number(v.zoom);
        var sheetZoomNum = Number(v.sheetZoom);
        var handleNum = Number(v.handle);
        return {
          dock: v.dock === "right" ? "right" : "left",
          // which views exist; anything unknown falls back to the historical "both"
          surface: v.surface === "panel" || v.surface === "curtain" ? v.surface : "both",
          scrollbar: v.scrollbar === "band" ? "band" : "bar",
          lang: v.lang === "zh" || v.lang === "en" ? v.lang : "auto",
          levels: levels || LEVELS_ALL.slice(),
          density: v.density === "compact" ? "compact" : "comfy",
          accent: normAccent(v.accent),
          glass: v.glass !== false,
          glassStrength: clampPct(v.glassStrength, 60),
          sheetHeight: clampFrac(v.sheetHeight, 1),
          zoom: isFinite(zoomNum) ? Math.min(2, Math.max(0.5, Math.round(zoomNum * 100) / 100)) : 1,
          sheetZoom: isFinite(sheetZoomNum) ? Math.min(2, Math.max(0.5, Math.round(sheetZoomNum * 100) / 100)) : 1,
          handle: isFinite(handleNum) ? Math.min(1, Math.max(0, Math.round(handleNum * 100) / 100)) : 0.5,
          fuzzy: v.fuzzy === true,
          hover: v.hover !== false,
          remember: v.remember !== false,
          autoLoad: v.autoLoad !== false,
          debug: v.debug === true
        };
      };
      var compute = function () {
        var local = localValues || (localValues = loadLocal());
        var over = hostOverlay(hostSnap);
        if (!over) return local;
        return {
          dock: over.dock, surface: over.surface, scrollbar: over.scrollbar, y: local.y, w: local.w, h: local.h,
          levels: over.levels, density: over.density, accent: over.accent,
          glass: over.glass, glassStrength: over.glassStrength, sheetHeight: over.sheetHeight,
          zoom: over.zoom, sheetZoom: over.sheetZoom, handle: over.handle, fuzzy: over.fuzzy, hover: over.hover,
          lang: over.lang, remember: over.remember, debug: over.debug, autoLoad: over.autoLoad
        };
      };
      var notify = function () {
        for (var i = 0; i < listeners.length; i++) {
          try { listeners[i](store.get()); } catch (e) {}
        }
      };
      // Fold write operations into the cached snapshot so the next read is already the
      // new value; the host's own answer replaces it when the write settles.
      var foldOps = function (snap, ops) {
        if (!snap || typeof snap.value !== "object" || snap.value === null) return snap;
        var value = Object.assign({}, snap.value);
        var user = snap.user && typeof snap.user === "object" ? Object.assign({}, snap.user) : {};
        for (var i = 0; i < ops.length; i++) {
          var field = ops[i].path[0];
          value[field] = ops[i].value;
          user[field] = ops[i].value;
        }
        return Object.assign({}, snap, { value: value, user: user });
      };
      var foldUnset = function (snap, field) {
        if (!snap || typeof snap.value !== "object" || snap.value === null) return snap;
        var value = Object.assign({}, snap.value); delete value[field];
        var user = snap.user && typeof snap.user === "object" ? Object.assign({}, snap.user) : {}; delete user[field];
        return Object.assign({}, snap, { value: value, user: user });
      };
      // Remove one field's entry from the host document's user layer (the mirror is
      // the caller's business). Used by the card's per-field reset — and by `set`,
      // for a write whose value IS the schema default.
      var unsetHostEntry = function (field) {
        if (!(HOST_FIELDS[field] && hostScope && hostSnap && hostSnap.writable === true)) return;
        hostSnap = foldUnset(hostSnap, field);
        var settle = function () {
          if (!hostScope) return;
          hostSnap = hostScope.getSnapshot();
          store.version++;
          notify();
        };
        try {
          var p = hostScope.unset(field);
          if (p && typeof p.then === "function") p.then(settle, settle);
        } catch (e) { settle(); }
      };
      var sendHost = function (ops) {
        if (!ops.length || !hostScope || !hostSnap || hostSnap.writable !== true) return;
        hostSnap = foldOps(hostSnap, ops);
        var settle = function () {
          if (!hostScope) return;
          hostSnap = hostScope.getSnapshot();
          store.version++;
          notify();
        };
        try {
          var p = hostScope.mutate(ops);
          if (p && typeof p.then === "function") p.then(settle, settle);
        } catch (e) { settle(); }
      };
      /**
       * One-time import: a 0.5.x install kept every preference in localStorage. The
       * first time the host layer answers, hand it any STORED value that differs from
       * the schema defaults — but only while the user layer is still empty, so a
       * preference already configured through the card is never stomped. The local
       * keys stay: they remain this browser's fallback on non-loopback pages.
       */
      var importLegacy = function () {
        if (!hostSnap || hostSnap.status !== "ready" || hostSnap.writable !== true) return;
        if (hostSnap.user && typeof hostSnap.user === "object" && Object.keys(hostSnap.user).length > 0) return;
        var local = localValues || loadLocal(); // the stored layer, NOT the merged view
        var ops = [];
        if (local.dock !== DEFAULTS.dock) ops.push({ op: "set", path: ["dock"], value: local.dock });
        if (local.lang !== DEFAULTS.lang) ops.push({ op: "set", path: ["lang"], value: local.lang });
        if (JSON.stringify(local.levels) !== JSON.stringify(DEFAULTS.levels)) ops.push({ op: "set", path: ["levels"], value: local.levels.slice() });
        if (local.zoom !== DEFAULTS.zoom) ops.push({ op: "set", path: ["zoom"], value: local.zoom });
        if (local.handle !== DEFAULTS.handle) ops.push({ op: "set", path: ["handle"], value: local.handle });
        if (local.fuzzy !== DEFAULTS.fuzzy) ops.push({ op: "set", path: ["fuzzy"], value: local.fuzzy });
        if (local.hover !== DEFAULTS.hover) ops.push({ op: "set", path: ["hover"], value: local.hover });
        if (local.debug !== DEFAULTS.debug) ops.push({ op: "set", path: ["debug"], value: local.debug });
        sendHost(ops);
      };
      var store = {
        version: 0,
        get: function () {
          if (values === null || valuesVersion !== store.version) {
            values = compute();
            valuesVersion = store.version;
          }
          return values;
        },
        /** Merge a patch: route it to the host document and/or the mirror, then tell every subscriber (panel + card). */
        set: function (patch) {
          var current = store.get();
          var next = {};
          var changed = false;
          for (var key in current) {
            if (!hasOwn(current, key)) continue;
            next[key] = hasOwn(patch, key) ? patch[key] : current[key];
            if (key === "levels") {
              if (JSON.stringify(next[key]) !== JSON.stringify(current[key])) changed = true;
            } else if (next[key] !== current[key]) changed = true;
          }
          if (!changed) return current;
          // A host-field write whose value IS the schema default is a reset, not a
          // customization: the entry leaves the user layer (the "customized" badge
          // goes with it) instead of pinning the default into the document.
          var resets = [];
          var ops = [];
          for (var k in patch) {
            if (!hasOwn(patch, k)) continue;
            if (!HOST_FIELDS[k]) continue;
            if (isDefaultValue(k, patch[k])) { resets.push(k); continue; }
            ops.push({ op: "set", path: [k], value: patch[k] });
          }
          sendHost(ops);
          write(patch); // the localStorage mirror (and the local-only y/w/h)
          for (var r = 0; r < resets.length; r++) unsetHostEntry(resets[r]);
          store.version++;
          notify();
          return store.get();
        },
        /**
         * Clear one field back to its base layer (the card's per-field reset): the
         * host entry is removed — the schema default takes over and the "customized"
         * badge goes away — and the mirror records the default for non-loopback pages.
         */
        unset: function (field) {
          // the mirror FIRST: clearing the host entry empties the user layer, and the
          // one-time import must not read a stale mirror value and push it right back
          var mirror = {};
          mirror[field] = field === "levels" ? DEFAULTS.levels.slice() : DEFAULTS[field];
          write(mirror);
          unsetHostEntry(field);
          store.version++;
          notify();
          return store.get();
        },
        subscribe: function (fn) {
          listeners.push(fn);
          return function () {
            var at = listeners.indexOf(fn);
            if (at >= 0) listeners.splice(at, 1);
          };
        },
        /** The raw host snapshot for surfaces that need more than the merged values (the card's badges). */
        host: function () { return hostSnap; },
        /**
         * Adopt the client settings scope: its snapshot becomes the authoritative layer
         * for the host-backed fields, and its changes flow through the store like any
         * other write.
         */
        attachHost: function (scope) {
          hostScope = scope;
          hostSnap = scope.getSnapshot();
          store.version++;
          notify();
          scope.subscribe(function () {
            hostSnap = scope.getSnapshot();
            store.version++;
            notify();
            importLegacy();
          });
          importLegacy();
        },
        /**
         * Re-read localStorage and tell every subscriber. Used when another tab writes
         * one of these keys (a `storage` event) — the cached snapshot would otherwise
         * keep the stale value for the rest of this page's life.
         */
        reload: function () {
          localValues = null;
          store.version++;
          var next = store.get();
          for (var i = 0; i < listeners.length; i++) {
            try { listeners[i](next); } catch (e) {}
          }
          return next;
        }
      };
      return store;
    })();
    // Read the live preferences from a component: the store is versioned so a plain
    // state counter is enough to re-render on every change.
    function usePrefs() {
      var box = react.useState(prefsStore.version);
      react.useEffect(function () {
        return prefsStore.subscribe(function () { box[1](prefsStore.version); });
      }, []);
      return prefsStore.get();
    }

    // ---- timestamp helpers (module scope: the stamp formatter is used by the
    // component AND by module-scope render helpers) ----
    // Accepts ms / seconds epochs and ISO strings; null when unreadable.
    function toDateOf(t) {
      if (t === undefined || t === null) return null;
      if (typeof t === "string") {
        var d0 = new Date(t);
        return isNaN(d0.getTime()) ? null : d0;
      }
      var n = Number(t);
      if (!isFinite(n) || n <= 0) return null;
      if (n < 1e12) n = n * 1000; // epoch seconds -> ms
      var d = new Date(n);
      return isNaN(d.getTime()) ? null : d;
    }
    function pad2Of(n) { return ("0" + n).slice(-2); }
    function startOfDayOf(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
    function fmtNumericDate(d) {
      return pad2Of(d.getFullYear() % 100) + "-" + pad2Of(d.getMonth() + 1) + "-" + pad2Of(d.getDate());
    }
    // A stamp the reader can place in time. Yesterday reads as a word in both
    // languages; Chinese also names the day before, while English falls straight
    // back to the numeric date for anything older (today is always just the clock).
    function fmtStampOf(t) {
      var d = toDateOf(t);
      if (!d) return "";
      var clock = pad2Of(d.getHours()) + ":" + pad2Of(d.getMinutes());
      var days = Math.round((startOfDayOf(d) - startOfDayOf(new Date())) / 86400000);
      if (days >= 0) return clock; // today (a future skew also reads as today)
      if (days === -1) return T("time.yesterday") + " " + clock;
      if (days === -2 && activeLang === "zh") return T("time.beforeYesterday") + " " + clock;
      return fmtNumericDate(d) + " " + clock;
    }
    // The jump in flight (null when none). A newer jump retires the previous one,
    // and the auto-follow stays out of the way while one is running.
    var glide = null;
    // Set once a jump has been seen handed back already finished: from then on the
    // glide is drawn frame by frame instead of asked for again.
    var smoothTeleports = false;


    // ---------- markdown helpers ----------
    function extractReplyText(node) {
      var blocks = node && node.data && node.data.blocks;
      if (!Array.isArray(blocks)) return "";
      var out = "";
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (b && typeof b === "object" && (b.kind === "text" || b.type === "text") && typeof b.text === "string") {
          out += b.text + "\n";
        }
      }
      return out;
    }

    // strip inline markdown from a heading title: **bold**, *italic*,
    // `code`, ~~strike~~, [link](url) -> link text
    function cleanTitle(t) {
      return t
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/__([^_]+)__/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/_([^_]+)_/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/~~([^~]+)~~/g, "$1")
        .trim();
    }

    // user messages carry their text in data.content (assistant replies use
    // data.blocks) — read whichever is present
    function extractUserText(node) {
      var d = node && node.data;
      if (!d) return "";
      var content = d.content;
      if (typeof content === "string") return content;
      if (Array.isArray(content)) {
        var out = "";
        for (var i = 0; i < content.length; i++) {
          var b = content[i];
          if (b && typeof b === "object" && (b.type === "text" || b.kind === "text") && typeof b.text === "string") {
            out += b.text + "\n";
          }
        }
        return out;
      }
      return extractReplyText(node);
    }

    // first non-empty line of a message, truncated for the outline header.
    // Scanning for the line instead of splitting the whole text matters: this is
    // called once per match inside the search loops, and a full split per call
    // made typing in the search box quadratic on long sessions.
    function previewText(text, max) {
      if (!text) return "";
      var s = String(text);
      var from = 0;
      for (;;) {
        var nl = s.indexOf("\n", from);
        var line = (nl === -1 ? s.slice(from) : s.slice(from, nl)).trim();
        if (line) return line.length > max ? line.slice(0, max) + "…" : line;
        if (nl === -1) return "";
        from = nl + 1;
      }
    }

    // ---------- normalized matching (fold, plus an optional fuzzy pass) ----------
    // Folding ignores differences that never change meaning: letter case,
    // full-width vs half-width forms (ＡＢ１２，), and runs of whitespace. `map`
    // keeps every folded character's ORIGINAL index, so a match found in folded
    // space still highlights the untouched DOM text. Folding is ALWAYS on — it is
    // correctness, not fuzziness: pasting "全角" text must find "全角" content.
    function foldWithMap(text) {
      var src = String(text === undefined || text === null ? "" : text);
      var out = "";
      var map = [];
      var prevSpace = false;
      for (var i = 0; i < src.length; i++) {
        var ch = src.charAt(i);
        var code = src.charCodeAt(i);
        if (code >= 0xFF01 && code <= 0xFF5E) ch = String.fromCharCode(code - 0xFEE0); // full-width ASCII
        else if (code === 0x3000) ch = " "; // ideographic space
        var lower = ch.toLowerCase();
        if (/\s/.test(lower)) {
          if (prevSpace) continue; // collapse a whitespace run to one space
          prevSpace = true;
          out += " ";
          map.push(i);
          continue;
        }
        prevSpace = false;
        out += lower;
        map.push(i);
      }
      map.push(src.length); // end sentinel: source index just past the last character
      return { text: out, map: map };
    }

    function foldQuery(q) {
      return foldWithMap(q).text.trim();
    }

    // Contiguous occurrences of the folded query — the panel's original
    // behaviour (case-insensitive, non-overlapping), now fold-aware.
    function exactMatches(folded, fq) {
      var hits = [];
      if (!fq) return hits;
      var at = 0;
      while ((at = folded.text.indexOf(fq, at)) !== -1) {
        hits.push({ ranges: [[folded.map[at], folded.map[at + fq.length]]] });
        at += fq.length;
      }
      return hits;
    }

    // How far apart the matched characters of one fuzzy hit may sit. Without a
    // bound, "提交" would match any text that happens to contain 提…交 somewhere,
    // which buries the real hits; the span keeps fuzzy useful for "关键字中间夹
    // 了别的字" without turning the list into noise.
    function fuzzySpan(fq) {
      return Math.max(12, fq.length * 2 + 8);
    }

    // Subsequence occurrences (fuzzy mode): the query's characters must appear in
    // order, each hit is the shortest window found from the current position, and
    // hits never overlap. Adjacent matched characters are merged into one range so
    // a contiguous hit still highlights as a whole word.
    function fuzzyMatches(folded, fq) {
      var hits = [];
      if (!fq) return hits;
      var span = fuzzySpan(fq);
      var from = 0;
      for (;;) {
        var start = -1;
        var at = from;
        var ranges = [];
        var ok = true;
        for (var i = 0; i < fq.length; i++) {
          var hit = folded.text.indexOf(fq.charAt(i), at);
          if (hit === -1 || (start !== -1 && hit - start > span)) { ok = false; break; }
          if (start === -1) start = hit;
          var raw = [folded.map[hit], folded.map[hit + 1]];
          var last = ranges.length > 0 ? ranges[ranges.length - 1] : null;
          if (last !== null && last[1] === raw[0] && folded.text.charAt(hit - 1) !== " ") last[1] = raw[1];
          else ranges.push(raw);
          at = hit + 1;
        }
        if (!ok) break;
        hits.push({ ranges: ranges });
        from = at;
        if (from >= folded.text.length) break;
      }
      return hits;
    }

    function findMatches(folded, fq, fuzzy) {
      if (!fq) return [];
      return fuzzy ? fuzzyMatches(folded, fq) : exactMatches(folded, fq);
    }

    // Number of hits of the folded query in `text` (used for ×N and n/N counts).
    function countOccurrences(text, q, fuzzy) {
      var fq = q && q.folded !== undefined ? q.folded : foldQuery(q);
      if (!text || !fq) return 0;
      return countFolded(foldedText(text), fq, !!fuzzy);
    }

    // ---------- cached folding for the search scan ----------
    // Search re-reads the SAME message texts on every keystroke — twice (the
    // match list and the result rows fold them independently) — so the folded
    // form is kept per text. Counting never needs the per-character index map,
    // so the cache stores the plain folded string plus, lazily, the flattened
    // one-line form the snippets are cut from.
    var searchFoldCache = new Map();
    // the fold itself (no cache): whitespace runs collapse to one space, and
    // full-width forms and case fold 1:1. Char-code tests instead of a regex per
    // character: this runs over every loaded message whenever a search starts.
    function foldString(src) {
      var out = "";
      var prevSpace = false;
      for (var i = 0; i < src.length; i++) {
        var code = src.charCodeAt(i);
        // whitespace of any kind (case folding never changes it)
        if (code === 32 || (code >= 9 && code <= 13) || code === 160 || code === 5760 ||
            (code >= 8192 && code <= 8202) || code === 8232 || code === 8233 || code === 8239 ||
            code === 8287 || code === 12288 || code === 65279) {
          if (prevSpace) continue; // collapse a whitespace run to one space
          prevSpace = true;
          out += " ";
          continue;
        }
        prevSpace = false;
        if (code >= 0xFF01 && code <= 0xFF5E) {
          // full-width ASCII to half-width, then case-fold the result
          var half = code - 0xFEE0;
          out += half >= 65 && half <= 90 ? String.fromCharCode(half + 32) : String.fromCharCode(half);
          continue;
        }
        if (code >= 65 && code <= 90) { out += String.fromCharCode(code + 32); continue; }
        if (code >= 97 && code <= 122 || code < 128) { out += src.charAt(i); continue; }
        // cased scripts outside ASCII (Greek, Cyrillic, …) fold via toLowerCase
        out += src.charAt(i).toLowerCase();
      }
      return out;
    }
    function foldWork(text) {
      var src = String(text === undefined || text === null ? "" : text);
      var w = searchFoldCache.get(src);
      if (w !== undefined) return w;
      w = { folded: foldString(src), flat: null, flatFolded: null };
      if (searchFoldCache.size > 1200) searchFoldCache.clear();
      searchFoldCache.set(src, w);
      return w;
    }
    function foldedText(text) {
      return foldWork(text).folded;
    }
    // the one-line form snippets are sliced from (whitespace collapsed). Its fold
    // lives on the same entry — a second cache key per message would evict twice
    // as fast and make every keystroke re-fold the session again.
    function flatWork(text) {
      var w = foldWork(text);
      if (w.flat === null) {
        w.flat = String(text === undefined || text === null ? "" : text).replace(/\s+/g, " ").trim();
        w.flatFolded = foldString(w.flat);
      }
      return w;
    }

    // Count only: the match scan without hit objects or ranges. Same walk as
    // findMatches, so the numbers agree with the stepping list.
    function countFolded(folded, fq, fuzzy) {
      if (!folded || !fq) return 0;
      if (!fuzzy) {
        var n = 0;
        var at = 0;
        while ((at = folded.indexOf(fq, at)) !== -1) {
          n++;
          at += fq.length;
        }
        return n;
      }
      var span = fuzzySpan(fq);
      var from = 0;
      var count = 0;
      for (;;) {
        var start = -1;
        var pos = from;
        var ok = true;
        for (var i = 0; i < fq.length; i++) {
          var hit = folded.indexOf(fq.charAt(i), pos);
          if (hit === -1 || (start !== -1 && hit - start > span)) { ok = false; break; }
          if (start === -1) start = hit;
          pos = hit + 1;
        }
        if (!ok) break;
        count++;
        from = pos;
        if (from >= folded.length) break;
      }
      return count;
    }

    // ---------- section bodies: subtitle + hover preview ----------
    // Body lines of one heading: everything after it up to the next heading in
    // the same message.
    function sectionPreview(lines, from, to, max) {
      if (!lines || from >= to) return "";
      var out = "";
      var fence = null;
      for (var i = from; i < to; i++) {
        var line = lines[i];
        var fm = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
        if (fence !== null) {
          if (fm && fm[1].charAt(0) === fence.char && fm[1].length >= fence.len && fm[2].trim() === "") fence = null;
          continue;
        }
        if (fm) { fence = { char: fm[1].charAt(0), len: fm[1].length }; continue; }
        var t = line.trim();
        if (t === "") continue;
        out += (out === "" ? "" : " ") + t;
        if (out.length >= max) return out.slice(0, max).trim() + "…";
      }
      return out;
    }

    // First readable sentence of a section — the outline row's subtitle. Skips
    // blank lines, code fences, table rules and bare bullet/emphasis markers so a
    // "###" block that opens with a table still gets a meaningful line.
    function firstSentence(lines, from, to, max) {
      if (!lines || from >= to) return "";
      var fence = null;
      for (var i = from; i < to; i++) {
        var line = lines[i];
        var fm = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
        if (fence !== null) {
          if (fm && fm[1].charAt(0) === fence.char && fm[1].length >= fence.len && fm[2].trim() === "") fence = null;
          continue;
        }
        if (fm) { fence = { char: fm[1].charAt(0), len: fm[1].length }; continue; }
        var t = line.trim().replace(/^[>+\-*]\s+/, "").replace(/^\d+[.)]\s+/, "");
        if (t === "" || /^[|\-=*_\s]+$/.test(t)) continue;
        t = cleanTitle(t);
        if (t === "") continue;
        return t.length > max ? t.slice(0, max).trim() + "…" : t;
      }
      return "";
    }

    // Headings are collected line by line so FENCED CODE BLOCKS can be skipped:
    // a "```" block that documents markdown (or shows a shell comment like
    // "# install") contains lines that look like headings but are code — they
    // must not become outline entries (they have no element to jump to, and they
    // shifted the index of the real headings).
    function parseHeadings(text) {
      var items = [];
      if (!text) return items;
      var lines = text.split("\n");
      var fence = null; // { char, len } while inside a fenced code block
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var fm = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
        if (fence !== null) {
          // a closing fence uses the same character, is at least as long and has
          // no info string after it
          if (fm && fm[1].charAt(0) === fence.char && fm[1].length >= fence.len && fm[2].trim() === "") fence = null;
          continue;
        }
        if (fm) { fence = { char: fm[1].charAt(0), len: fm[1].length }; continue; }
        var m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (m !== null) items.push({ level: m[1].length, title: cleanTitle(m[2].trim()), line: i });
      }
      return items;
    }

    function buildTree(headings, time) {
      var root = { level: 0, children: [] };
      var stack = [root];
      for (var i = 0; i < headings.length; i++) {
        var h = headings[i];
        while (stack.length > 1 && stack[stack.length - 1].level >= h.level) stack.pop();
        var node = { level: h.level, title: h.title, key: h.key, idx: h.idx, sub: h.sub, preview: h.preview, time: time, children: [] };
        stack[stack.length - 1].children.push(node);
        stack.push(node);
      }
      return root.children;
    }

    // ---- per-node extraction cache ----
    // The conversation store keeps the same node objects for unchanged messages,
    // so a streaming update only re-joins/re-parses the node that actually
    // changed instead of every message in the history.
    var EMPTY_HEADINGS = [];
    var EMPTY_LINES = [];
    var nodeInfoCache = new Map();
    function nodeInfo(key, node) {
      var isUser = node.kind === "user";
      var blocks = node.data ? node.data.blocks : undefined;
      var cached = nodeInfoCache.get(key);
      if (cached !== undefined &&
        (cached.node === node || (blocks !== undefined && cached.blocks === blocks && cached.user === isUser))) {
        return cached;
      }
      var text = isUser ? extractUserText(node) : extractReplyText(node);
      var lines = text ? text.split("\n") : EMPTY_LINES;
      var headings = node.kind === "assistant-step" ? parseHeadings(text) : EMPTY_HEADINGS;
      // per-heading subtitle (first sentence) + hover preview (section opening) —
      // computed here, with the parse, so streaming updates only pay for the node
      // that actually changed. `line` marks where the heading sits in `lines`, and
      // its section runs to the next heading of ANY level (or the message end).
      for (var hi = 0; hi < headings.length; hi++) {
        var toLine = hi + 1 < headings.length ? headings[hi + 1].line : lines.length;
        headings[hi].sub = firstSentence(lines, headings[hi].line + 1, toLine, 44);
        headings[hi].preview = sectionPreview(lines, headings[hi].line + 1, toLine, 260);
      }
      var info = {
        node: node,
        blocks: blocks,
        user: isUser,
        text: text,
        lines: lines,
        headings: headings
      };
      nodeInfoCache.set(key, info);
      return info;
    }
    // Drop cache records whose node left the conversation (bounded growth).
    function pruneNodeInfo(seen) {
      if (nodeInfoCache.size <= 200) return;
      nodeInfoCache.forEach(function (value, key) {
        if (!seen[key]) nodeInfoCache.delete(key);
      });
    }

    // stable id for one heading occurrence (a message can hold several)
    function headingId(h) {
      return h.key + "#" + h.idx;
    }

    // Split `text` into runs around the hits of `q`, so the caller can render the
    // hits distinctly. Returns [{ text, hit }, ...]. Runs on folded text, so a
    // full-width or differently-cased match is highlighted where it really sits,
    // and a fuzzy hit paints each matched character run.
    function highlightParts(text, q, fuzzy) {
      var parts = [];
      if (!text) return parts;
      var fq = foldQuery(q);
      if (!fq) return [{ text: text, hit: false }];
      var hits = findMatches(foldWithMap(text), fq, !!fuzzy);
      if (hits.length === 0) return [{ text: text, hit: false }];
      var cursor = 0;
      for (var i = 0; i < hits.length; i++) {
        var ranges = hits[i].ranges;
        for (var r = 0; r < ranges.length; r++) {
          var from = ranges[r][0];
          var to = ranges[r][1];
          if (from < cursor || to <= from) continue;
          if (from > cursor) parts.push({ text: text.slice(cursor, from), hit: false });
          parts.push({ text: text.slice(from, to), hit: true });
          cursor = to;
        }
      }
      if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false });
      return parts;
    }

    // A one-line window around the first hit of `q` in `text` (for search results).
    // Cuts from the cached flattened form: folding it is index-stable (the
    // whitespace is already collapsed), so the folded hit position slices it
    // directly — no per-call re-fold of the whole message.
    function snippetAround(text, q, span, fuzzy) {
      if (!text) return "";
      var w = flatWork(text);
      var fq = foldQuery(q);
      if (!fq) return previewText(w.flat, span * 2);
      var at = firstHitIndex(w.flatFolded, fq, !!fuzzy);
      if (at < 0) return previewText(w.flat, span * 2);
      var start = Math.max(0, at - span);
      var end = Math.min(w.flat.length, at + span * 2);
      return (start > 0 ? "…" : "") + w.flat.slice(start, end) + (end < w.flat.length ? "…" : "");
    }

    // folded-space index of the first hit's first character (-1 when there is none)
    function firstHitIndex(folded, fq, fuzzy) {
      if (!folded || !fq) return -1;
      if (!fuzzy) return folded.indexOf(fq);
      var span = fuzzySpan(fq);
      var start = -1;
      var at = 0;
      for (var i = 0; i < fq.length; i++) {
        var hit = folded.indexOf(fq.charAt(i), at);
        if (hit === -1 || (start !== -1 && hit - start > span)) return -1;
        if (start === -1) start = hit;
        at = hit + 1;
      }
      return start;
    }

    // ---------- reaching this plugin's own settings screen ----------
    // The host's own navigation first (see `openPluginSettingsPage`), then the DOM
    // chain below, and nothing silent on the way: a click that cannot land warns.
    //
    // Measured on 0.2.0-rc.2: the Plugins page publishes every entry as
    // `data-plugin-item="<id>"` — this plugin's id is `quick-toc` — and renders the
    // card's title as a button, which is the host's own open gesture. There is no
    // `data-section` anywhere in this host line, so the navigation-cell route below
    // is a legacy fallback, not the way in.
    var SETTINGS_NAV_ITEM_ATTR = "data-section";
    var SETTINGS_NAV_ITEM_VALUE = "plugins";
    var SETTINGS_NAV_CURRENT_ATTR = "aria-current";
    var SETTINGS_LAUNCHER_HASPOPUP = "dialog";
    // The plugin's own card, host-published: the Installed-group card of this
    // PACKAGE (measured on 0.2.0-rc.2) and, on hosts that still render one, the
    // older item seat. THIS plugin registers neither by hand — the package card
    // comes from its installation, and the item seat belongs to official plugins.
    var PLUGIN_PKG_ATTR = "data-plugin-package";
    var PLUGIN_PKG_VALUE = "dsh-quick-toc";
    var PLUGIN_ITEM_ATTR = "data-plugin-item";
    var PLUGIN_ITEM_VALUE = "quick-toc";
    // Labels are compared for EQUALITY, never as substrings: a sidebar session
    // titled "quick-toc 插件开发" is not this plugin's entry, and treating it as one
    // is exactly the bug that sent this button to the wrong place.
    var PLUGIN_TEXTS = ["对话大纲", "quick toc", "quick-toc", "dsh-quick-toc", "conversation outline"];
    var PLUGIN_CONFIG_TEXTS = ["插件配置", "plugin configuration", "plugin config"];
    var PLUGIN_CARD_CANDIDATES = "[data-plugin-item], button, a, [role=button], [role=tab], [role=menuitem], [role=link]";
    var PLUGIN_TAB_CANDIDATES = "button, a, [role=tab], [role=button]";
    var SETTINGS_NAV_TEXTS = ["插件", "Plugins", "Plugin", "プラグイン", "플러그인"];
    var SETTINGS_LAUNCHER_TEXTS = ["设置", "Settings", "設定", "설정", "Einstellungen"];
    var SETTINGS_PANEL_ID = "plugins";
    var SETTINGS_BUNDLE_NAME = "dsh-quick-toc";
    function readNodeText(node) {
      if (node === null || node === undefined) return "";
      var text = node.textContent;
      return typeof text === "string" ? text : "";
    }
    function readNodeAttr(node, name) {
      if (node === null || node === undefined || typeof node.getAttribute !== "function") return "";
      var value = node.getAttribute(name);
      return value === null || value === undefined ? "" : String(value);
    }
    // A node's own label: whitespace collapsed, case folded — what an exact match
    // is compared against.
    function nodeLabel(node) {
      return readNodeText(node).replace(/\s+/g, " ").trim().toLowerCase();
    }
    // Whether the node itself is the thing a user clicks (not a list item that
    // merely CONTAINS the clickable).
    function isClickableSelf(node) {
      var tag = typeof node.tagName === "string" ? node.tagName.toLowerCase() : "";
      if (tag === "button" || tag === "a") return true;
      var role = readNodeAttr(node, "role").toLowerCase();
      return role === "button" || role === "tab" || role === "menuitem" || role === "link" || role === "option";
    }
    // Whether one element is a settings navigation cell that opens the Plugins
    // screen: the entry's own id as a data attribute first (the one form that does
    // not depend on a label's language), then an exactly labelled current cell.
    function isSettingsNavItem(node) {
      if (node === null || node === undefined || typeof node !== "object") return false;
      if (readNodeAttr(node, SETTINGS_NAV_ITEM_ATTR) === SETTINGS_NAV_ITEM_VALUE) return true;
      if (readNodeAttr(node, SETTINGS_NAV_CURRENT_ATTR) === "") return false;
      var label = nodeLabel(node);
      if (label === "") return false;
      for (var i = 0; i < SETTINGS_NAV_TEXTS.length; i++) {
        if (label === SETTINGS_NAV_TEXTS[i].toLowerCase()) return true;
      }
      return false;
    }
    // Whether one element is THIS plugin's own row in the Plugins list.
    //
    // The shipped id is the only evidence trusted on its own. The label route needs
    // a node that is clickable ITSELF — a container whose text happens to mention
    // the plugin (a session row, a message that names it) is never the entry, and
    // clicking "the first button inside it" is how the jump used to land somewhere
    // else entirely.
    function isPluginEntry(node) {
      if (node === null || node === undefined || typeof node !== "object") return false;
      if (readNodeAttr(node, PLUGIN_ITEM_ATTR) === PLUGIN_ITEM_VALUE) return true;
      if (!isClickableSelf(node)) return false;
      var label = nodeLabel(node);
      if (label === "") return false;
      for (var i = 0; i < PLUGIN_TEXTS.length; i++) {
        if (label === PLUGIN_TEXTS[i].toLowerCase()) return true;
      }
      return false;
    }
    function isPluginConfigTab(node) {
      if (node === null || node === undefined || typeof node !== "object") return false;
      if (!isClickableSelf(node)) return false;
      var label = nodeLabel(node);
      if (label === "") return false;
      for (var i = 0; i < PLUGIN_CONFIG_TEXTS.length; i++) {
        if (label === PLUGIN_CONFIG_TEXTS[i].toLowerCase()) return true;
      }
      return false;
    }
    function isSettingsLauncher(node) {
      if (node === null || node === undefined || typeof node !== "object") return false;
      if (readNodeAttr(node, "aria-haspopup") !== SETTINGS_LAUNCHER_HASPOPUP) return false;
      var label = (readNodeAttr(node, "aria-label") || readNodeAttr(node, "title") || readNodeText(node))
        .trim().toLowerCase();
      if (label === "") return false;
      for (var i = 0; i < SETTINGS_LAUNCHER_TEXTS.length; i++) {
        if (label.indexOf(SETTINGS_LAUNCHER_TEXTS[i].toLowerCase()) >= 0) return true;
      }
      return false;
    }
    function dispatchSynthetic(node, type) {
      if (node === null || node === undefined || typeof node.dispatchEvent !== "function") return false;
      var win = typeof globalThis !== "undefined" ? globalThis : null;
      var View = win !== null && win.MouseEvent !== undefined ? win.MouseEvent : null;
      var event = null;
      try {
        event = View !== null
          ? new View(type, { bubbles: true, cancelable: true, view: win })
          : { type: type, bubbles: true, cancelable: true, defaultPrevented: false, preventDefault: function () {} };
      } catch (e) {
        event = { type: type, bubbles: true, cancelable: true, defaultPrevented: false, preventDefault: function () {} };
      }
      try {
        node.dispatchEvent(event);
        return true;
      } catch (e) {
        return false;
      }
    }
    // Whether a node sits somewhere whose text names this plugin without being its
    // settings entry: our OWN panel, or the sidebar's session list (a conversation
    // titled "quick-toc 插件开发" is not the plugin's page).
    function isForeignNode(node) {
      if (node === null || node === undefined) return true;
      try {
        if (typeof node.closest === "function") {
          if (node.closest(".dqt-list, .dqt-header, .dqt-sheet-chrome") !== null) return true;
          if (node.closest('[role="treeview"], [role="tree"], [data-row-key]') !== null) return true;
        }
      } catch (e) { return false; }
      return false;
    }
    // The element that opens a plugin's page from its entry card: the card itself is
    // a list item with no handler of its own, and the host renders the title button
    // inside it as the open gesture.
    function pluginCardTarget(card) {
      if (isClickableSelf(card)) return card;
      if (typeof card.querySelector === "function") {
        var button = null;
        try {
          button = card.querySelector("button");
        } catch (e) { button = null; }
        if (button !== null && button !== undefined) return button;
      }
      return card;
    }
    // THIS plugin's own card in the Plugins page, or null. Three shapes, in the
    // order they can be trusted: the Installed-group card of this PACKAGE (its
    // title button is the host's own open gesture), the older item seat for hosts
    // that still render one, and — for a host that publishes neither — a node that
    // is clickable itself and labelled exactly with one of this plugin's names.
    // Nothing else: a loose label match on a container, then a click on whatever
    // button sat inside it, is what used to send this button somewhere else
    // entirely.
    function settingsPluginEntry(doc) {
      if (doc === null || doc === undefined || typeof doc.querySelectorAll !== "function") return null;
      var card = null;
      var i;
      try {
        if (typeof doc.querySelector === "function") {
          card = doc.querySelector("[" + PLUGIN_PKG_ATTR + '="' + PLUGIN_PKG_VALUE + '"]')
            || doc.querySelector("[" + PLUGIN_ITEM_ATTR + '="' + PLUGIN_ITEM_VALUE + '"]');
        }
      } catch (e) { card = null; }
      if (card !== null && card !== undefined && !isForeignNode(card)) return pluginCardTarget(card);
      var candidates = null;
      try {
        candidates = doc.querySelectorAll(PLUGIN_CARD_CANDIDATES);
      } catch (e) {
        return null;
      }
      for (var i = 0; i < candidates.length; i++) {
        var node = candidates[i];
        if (isForeignNode(node)) continue;
        if (!isClickableSelf(node)) continue;
        if (!isPluginEntry(node)) continue;
        return node;
      }
      return null;
    }
    // The shortest route to the Plugins screen, or null. Plans are plain clicks —
    // nothing here pokes at a framework's internals.
    function findSettingsEntry(doc, options) {
      if (doc === null || doc === undefined || typeof doc !== "object") return null;
      var opts = options !== null && typeof options === "object" ? options : {};
      var all = function () {
        var found = typeof doc.querySelectorAll === "function" ? doc.querySelectorAll("button") : null;
        return found === null || found === undefined ? [] : found;
      };
      var first = function (predicate) {
        var nodes = all();
        for (var i = 0; i < nodes.length; i++) {
          if (predicate(nodes[i])) return nodes[i];
        }
        return null;
      };
      var cellWithAttr = function () {
        return first(function (node) {
          return readNodeAttr(node, SETTINGS_NAV_ITEM_ATTR) === SETTINGS_NAV_ITEM_VALUE;
        });
      };
      var cellByText = function () {
        return first(function (node) {
          return readNodeAttr(node, SETTINGS_NAV_CURRENT_ATTR) !== "" && isSettingsNavItem(node);
        });
      };
      var launcher = function () { return first(isSettingsLauncher); };
      var firstIn = function (selector, predicate) {
        var nodes = typeof doc.querySelectorAll === "function" ? doc.querySelectorAll(selector) : [];
        for (var i = 0; i < nodes.length; i++) {
          if (predicate(nodes[i])) return nodes[i];
        }
        return null;
      };
      var pluginConfigTab = function () { return firstIn(PLUGIN_TAB_CANDIDATES, isPluginConfigTab); };
      var sectionPlan = function (kind, why, node) {
        return {
          kind: kind,
          why: why,
          node: node,
          run: function () { return dispatchSynthetic(node, "click"); }
        };
      };
      // every route shares the tail: the Plugins cell, then THIS plugin's row
      // inside it, then its configuration tab when the host has one (a host that
      // shows the configuration inline has no such tab — not a failure)
      var withPluginEntry = function (plan) {
        var opened = plan.run;
        plan.run = function () {
          var reached = opened();
          if (typeof opts.retry !== "function") return reached;
          var entry = opts.retry(function () { return settingsPluginEntry(doc); });
          if (entry === null) return reached;
          return opts.retry(pluginConfigTab) || entry;
        };
        return plan;
      };
      // the plugin may ship its own SIDEBAR entry — clicking it opens the
      // configuration directly and there is no settings route to walk
      var sidebarEntry = settingsPluginEntry(doc);
      if (sidebarEntry !== null) {
        return {
          kind: "sidebar-entry",
          why: "the plugin ships its own entry; it opens the configuration directly",
          node: sidebarEntry,
          run: function () { return dispatchSynthetic(sidebarEntry, "click"); }
        };
      }
      var canonical = cellWithAttr();
      if (canonical !== null) {
        return withPluginEntry(sectionPlan("section-attr", "the Plugins entry ships its own id as a data attribute", canonical));
      }
      var byText = cellByText();
      if (byText !== null) {
        return withPluginEntry(sectionPlan("section-text", "the Plugins entry was matched by its translated label", byText));
      }
      var opener = launcher();
      if (opener === null) return null;
      return withPluginEntry({
        kind: "launcher",
        why: "only the sidebar's settings launcher is on screen; the entry is picked after it opens",
        node: opener,
        run: function () {
          var reached = dispatchSynthetic(opener, "click");
          if (typeof opts.retry !== "function") return reached;
          return opts.retry(cellWithAttr) || opts.retry(cellByText) || reached;
        }
      });
    }

    // The host context `apply` received: the settings button's navigation
    // services are looked up through it, never declared as dependencies (a
    // required inject would park this whole package on a host without them).
    var settingsHostCtx = null;
    function settingsService(name) {
      var ctx = settingsHostCtx;
      if (ctx === null || ctx === undefined) return null;
      try {
        if (typeof ctx.get === "function") {
          var found = ctx.get(name);
          if (found) return found;
        }
      } catch (e) { /* fall through to the property read */ }
      try {
        return ctx[name] || null;
      } catch (e) {
        return null;
      }
    }
    // Click THIS plugin's entry on the Plugins page once the page has mounted it.
    //
    // The card appears a commit or two after the panel switch, and the inventory
    // itself may still be loading, so the lookup polls briefly instead of giving up
    // on the first frame; twenty tries at 200 ms is well past a page paint and still
    // reads as one gesture.
    function clickSettingsEntry(done) {
      var tries = 0;
      var step = function () {
        tries += 1;
        var target = settingsPluginEntry(document);
        if (target !== null) {
          done(dispatchSynthetic(target, "click") === true);
          return;
        }
        if (tries >= 20) { done(false); return; }
        setTimeout(step, 200);
      };
      step();
    }
    // The host's own navigation first: the Plugins page is a main panel the layout
    // service selects by id, and the entry inside it is the host's own card — the
    // same two steps a user performs by hand. Measured on 0.2.0-rc.2: both services
    // are published, and this plugin's card is `[data-plugin-item="quick-toc"]`.
    //
    // Order: select the Plugins panel and click THIS plugin's card; if the card never
    // mounts, ask `pluginNavigation.openBundle` for the package's own page; failing
    // both, the caller keeps the DOM chain.
    function openPluginSettingsPage(warn) {
      var nav = settingsService("pluginNavigation");
      var layout = settingsService("layout");
      var canBundle = nav !== null && nav !== undefined && typeof nav.openBundle === "function";
      var canPanel = layout !== null && layout !== undefined && typeof layout.selectPanel === "function";
      var openBundle = function () {
        if (!canBundle) return false;
        try {
          nav.openBundle(SETTINGS_BUNDLE_NAME);
          return true;
        } catch (e) {
          warn("the plugin navigation service refused the package");
          return false;
        }
      };
      if (!canPanel) return openBundle();
      try {
        layout.selectPanel(SETTINGS_PANEL_ID);
      } catch (e) {
        return openBundle();
      }
      // the page mounts a commit after the panel switch: the card click waits for it
      clickSettingsEntry(function (clicked) {
        if (clicked) return;
        if (openBundle()) return;
        warn("the Plugins page never mounted this plugin's entry");
      });
      return true;
    }
    // Go to this plugin's own settings screen, with every route the host offers;
    // nothing is silent — a click that cannot land reports why.
    function openSettingsScreen(reason, report) {
      var tag = typeof reason === "string" && reason !== "" ? reason : "settings button";
      var warn = typeof report === "function" ? report : function () {};
      if (openPluginSettingsPage(function (detail) { warn(tag, detail); })) return true;
      var attempts = 0;
      var retry = function (select) {
        // the dialog mounts in one commit, and the row mounts one commit after
        // the cell; six frames is far more than that and still short enough that
        // a miss reads as "nothing happened"
        attempts += 1;
        if (attempts > 6) return null;
        var found = select();
        if (found === null) return null;
        dispatchSynthetic(found, "click");
        return found;
      };
      var plan = findSettingsEntry(document, { retry: retry });
      if (plan === null) {
        warn(tag, "no settings entry and no settings launcher on screen");
        return false;
      }
      var taken = plan.run();
      return taken !== false && taken !== null;
    }

    // strict lookup: exact dataset match or CSS-escaped selector only —
    // no fuzzy contains matching (avoids landing on the wrong row);
    // hidden rows (zero rect, e.g. duplicate/hidden copies) are skipped
    function findRowStrict(key) {
      if (!key) return null;
      var rows = document.querySelectorAll("[data-chat-anchor-key]");
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].dataset && rows[i].dataset.chatAnchorKey === key) {
          var r = rows[i].getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return rows[i];
        }
      }
      try {
        var el = document.querySelector('[data-chat-anchor-key="' + window.CSS.escape(key) + '"]');
        if (el) {
          var r2 = el.getBoundingClientRect();
          if (r2.width > 0 && r2.height > 0) return el;
        }
      } catch (e) {}
      return null;
    }

    function findRow(key) {
      if (!key) return null;
      var rows = document.querySelectorAll("[data-chat-anchor-key]");
      // 1) exact dataset match
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].dataset && rows[i].dataset.chatAnchorKey === key) return rows[i];
      }
      // 2) CSS attribute selector (keys may contain special chars)
      try {
        var el = document.querySelector('[data-chat-anchor-key="' + window.CSS.escape(key) + '"]');
        if (el) return el;
      } catch (e) {}
      // 3) contains match (one side may be prefixed/suffixed)
      for (var j = 0; j < rows.length; j++) {
        var k = rows[j].dataset && rows[j].dataset.chatAnchorKey;
        if (k && (k.indexOf(key) >= 0 || key.indexOf(k) >= 0)) return rows[j];
      }
      return null;
    }

    // count every occurrence of q (case-insensitive) inside text
    // find the conversation's "load older messages" button (scoped to the
    // conversation scrollport so panel buttons are never matched)
    function findLoadOlderButton() {
      var sp = document.querySelector("[data-conversation-scroll]");
      if (!sp) return null;
      var buttons = sp.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) {
        var t = (buttons[i].textContent || "").trim();
        if (/加载|更早|loadOlder|older/i.test(t)) return buttons[i];
      }
      return null;
    }

    // ---- which view is the conversation area showing? ----
    // The center column hosts ONE view at a time (chat / trajectory / context /
    // any plugin view): DSH renders only the selected view entry, but the
    // scrollport is shared, so our overlay would otherwise float over every view.
    // The tab list (rendered when there is more than one view) marks the active
    // view with aria-selected; ui-chat registers the chat view with order 0, so
    // its tab comes first. Anything unknowable degrades to "chat" (visible).
    var CHAT_VIEW_LABELS = ["对话", "chat"];
    // Cached so the fast poll costs one isConnected check in the common case.
    // ONLY a tab list found by the scoped walk may enter this cache — see below.
    var _chatTablistCache = null;
    function conversationTablist() {
      var cached = _chatTablistCache;
      if (cached && cached.isConnected) return cached;
      var found = null;
      // Scope the lookup to the conversation area: walk up from the shared
      // scrollport and take the first tab list an ancestor owns, so an
      // unrelated tab list (e.g. inside a settings dialog) can never match.
      var sp = document.querySelector("[data-conversation-scroll]");
      if (sp && sp.parentElement !== undefined) {
        var node = sp;
        for (var d = 0; d < 6 && node && !found; d++) {
          node = node.parentElement;
          if (node) found = node.querySelector('[role="tablist"]');
        }
        if (found) {
          _chatTablistCache = found;
          return found;
        }
        // The walk ran and found nothing: there is no view tab list right now
        // (a single view, or the host keeps its tabs elsewhere). Do NOT fall back
        // to the document — the first [role="tablist"] on the page can belong to
        // another plugin's floating panel (measured: dsh-fonttune's 界面/代码/对话
        // strip, 38px tall at mid-screen). Anchoring the curtain to that strip
        // put the droplet in the middle of the conversation.
        return null;
      }
      // No scrollport to walk from yet (home screen, early boot) or its DOM
      // cannot be walked (test stubs): a document-wide match is only a guess, so
      // it is NEVER cached. Caching one is exactly what kept a foreign tab list
      // as the anchor long after the conversation's own view tabs had appeared
      // (the cache only asked isConnected; a floating panel stays connected).
      return document.querySelector('[role="tablist"]');
    }
    // ---- a triangle with small rounded corners ---------------------------------------------
    // Built as a path: each vertex becomes a quadratic Bézier whose CONTROL POINT is that
    // vertex and whose ends walk `t` down the two edges it joins, so only the corners are
    // touched and the edges stay straight. A quadratic corner falls short of its vertex by
    // `0.5 * t * cos(half angle)`, so every vertex is first pushed straight out by exactly that
    // much — that is what keeps the glyph's outer size equal to the sharp triangle it replaces
    // (rounding without it cost the slim handle tip 9% of its height; merely stroking the sharp
    // path rounds it too, but fattens the whole shape by half the stroke instead). All three
    // pointer glyphs — both handles' tips and the dock toggle — come from here, so they share
    // one silhouette.
    function roundedTrianglePath(pts, r) {
      var num = function (v) { return String(Math.round(v * 100) / 100); };
      var unit = function (from, to) {
        var dx = to.x - from.x, dy = to.y - from.y;
        var l = Math.sqrt(dx * dx + dy * dy) || 1;
        return { x: dx / l, y: dy / l, len: l };
      };
      // 1) push each vertex out along its angle bisector by the corner's own shortfall
      var v = [];
      for (var k = 0; k < 3; k++) {
        var p = pts[(k + 2) % 3], c = pts[k], n = pts[(k + 1) % 3];
        var a1 = unit(c, p), a2 = unit(c, n);
        var cosA = Math.max(-1, Math.min(1, a1.x * a2.x + a1.y * a2.y));
        var t = Math.min(r, a1.len / 3, a2.len / 3);
        var short = 0.5 * t * Math.cos(Math.acos(cosA) / 2);
        var bx = a1.x + a2.x, by = a1.y + a2.y;
        var bl = Math.sqrt(bx * bx + by * by) || 1;   // bisector points into the shape
        v.push({ x: c.x - (bx / bl) * short, y: c.y - (by / bl) * short });
      }
      // 2) round the pushed-out corners
      var out = "";
      for (var i = 0; i < 3; i++) {
        var prev = v[(i + 2) % 3], cur = v[i], next = v[(i + 1) % 3];
        var b1 = unit(cur, prev), b2 = unit(cur, next);
        var t1 = Math.min(r, b1.len / 3), t2 = Math.min(r, b2.len / 3);
        var ax = cur.x + b1.x * t1, ay = cur.y + b1.y * t1;
        var cx = cur.x + b2.x * t2, cy = cur.y + b2.y * t2;
        out += (i === 0 ? "M" : "L") + num(ax) + " " + num(ay) +
          "Q" + num(cur.x) + " " + num(cur.y) + " " + num(cx) + " " + num(cy);
      }
      return out + "Z";
    }
    function isChatViewActive() {
      try {
        var tablist = conversationTablist();
        if (!tablist) return true; // a single view: no tab list, and it is chat
        var tabs = tablist.querySelectorAll('button[role="tab"]');
        if (tabs.length < 2) return true;
        var activeIdx = -1;
        var chatIdx = -1;
        for (var i = 0; i < tabs.length; i++) {
          var label = (tabs[i].textContent || "").trim().toLowerCase();
          if (chatIdx === -1 && CHAT_VIEW_LABELS.indexOf(label) !== -1) chatIdx = i;
          if (activeIdx === -1 && tabs[i].getAttribute("aria-selected") === "true") activeIdx = i;
        }
        if (activeIdx === -1) return true; // no explicit selection -> assume chat
        if (chatIdx === -1) chatIdx = 0; // chat is order 0 -> the first tab
        return activeIdx === chatIdx;
      } catch (e) {
        return true;
      }
    }

    // ---- search keyword highlight in the conversation ----
    var highlightSpans = [];

    function clearHighlights() {
      for (var i = 0; i < highlightSpans.length; i++) {
        var s = highlightSpans[i];
        if (s.parentNode) {
          var t = document.createTextNode(s.textContent);
          s.parentNode.replaceChild(t, s);
        }
      }
      highlightSpans = [];
    }

    // wrap every hit of q inside row's text nodes; the hit at `currentOcc` gets a
    // distinct "current" highlight. Matching runs on FOLDED text (case/full-width/
    // whitespace insensitive) and, in fuzzy mode, on subsequences — a hit is then a
    // set of character ranges, so one fuzzy hit can paint several spans.
    // NOTE: these fills sit ON TOP OF conversation text, so they stay deliberately
    // stronger than the panel's UI tints (C.chip / C.groupTint); only the current
    // hit's outline reuses the shared accent value.
    function highlightRow(row, q, currentOcc, fuzzy, rgb) {
      if (!row || !q) return;
      var fq = foldQuery(q);
      if (!fq) return;
      var walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, null);
      var textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      var occ = 0;
      for (var i = 0; i < textNodes.length; i++) {
        var node = textNodes[i];
        var text = node.nodeValue;
        if (!text) continue;
        var hits = findMatches(foldWithMap(text), fq, !!fuzzy);
        if (hits.length === 0) continue;
        var frag = document.createDocumentFragment();
        // EVERY hit inside this text node must be wrapped, in order: the caller
        // addresses hits by their global index (`occ`), which is counted over the
        // message text. Wrapping only the first one per text node made a second
        // hit on the same line un-markable, so stepping to it found no
        // `.dqt-current` and fell back to a plain scroll with no highlight.
        var cursor = 0;
        for (var h = 0; h < hits.length; h++) {
          var isCurrent = occ === currentOcc;
          occ++;
          var ranges = hits[h].ranges;
          for (var r = 0; r < ranges.length; r++) {
            var from = ranges[r][0];
            var to = ranges[r][1];
            if (from < cursor || to <= from) continue;
            if (from > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, from)));
            var mark = document.createElement("span");
            var hitRgb = rgb || "79,140,255";
            if (isCurrent) {
              mark.className = "dqt-current";
              mark.style.background = "rgba(" + hitRgb + ",0.55)";
              mark.style.boxShadow = "0 0 0 1px rgba(" + hitRgb + ",0.85)";
            } else {
              mark.style.background = "rgba(" + hitRgb + ",0.32)";
            }
            mark.style.borderRadius = "2px";
            mark.style.color = "inherit";
            mark.textContent = text.slice(from, to);
            frag.appendChild(mark);
            highlightSpans.push(mark);
            cursor = to;
          }
        }
        if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
        node.parentNode.replaceChild(frag, node);
      }
    }

    // ---------- theme colors: DSH CSS variables (adapt to light/dark) ----------
    var C = {
      panelBg: "var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96))",
      panelBorder: "var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25))",
      text: "var(--dsw-alias-label-primary, #e8eaee)",
      muted: "var(--dsw-alias-label-secondary, #9aa0ab)",
      // the plugin's own blue, NOT the host's brand token: that token is near-black
      // in light themes, and every accent piece (guides, search ring, preview bar,
      // pin core) turned black with it
      accent: "#4F8CFF",
      // the selection triplet, for callers that paint their own alphas (search
      // hit marks): same hue as every tint above, in one place
      accentRgb: "79,140,255",
      // terminal turn failures (a reply that never arrived) get the host's own
      // error colour, so the outline speaks the same language as the transcript
      error: "var(--dsw-alias-state-error-primary, #e5534b)",
      hover: "var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.08))",
      // ONE source for every "this control is on / this button is open / this match
      // is current" tint, so the panel cannot drift into five near-identical blues.
      chip: "rgba(79, 140, 255, 0.18)",
      // the followed group is a LARGE surface: same hue, lighter fill, with a
      // closing outline + accent bar so the block reads as a finished shape.
      groupTint: "rgba(79, 140, 255, 0.10)",
      groupEdge: "rgba(79, 140, 255, 0.85)",
      groupEdgeSoft: "rgba(79, 140, 255, 0.35)",
      // the curtain's bottom edge: a fixed mid-grey line that reads on both themes
      // (the l2 token is too faint to see against the conversation below)
      sheetEdge: "rgba(120, 120, 120, 0.5)",
      // the curtain's outer shadow: bottom only. The curtain meets its box edge to
      // edge at the left and right, so the negative spreads keep the vertical seams
      // free of shadow while the bottom — rounded corners included — lifts off the
      // conversation below.
      sheetShadow: "0 14px 22px -12px rgba(0, 0, 0, 0.35), 0 6px 12px -10px rgba(0, 0, 0, 0.25)",
      // ---- glass surface (the 0.10.0 visual upgrade) -------------------------
      // The panel and the curtain are the same colour at GLASS_PCT plus a small
      // backdrop blur; the two 1px inset lines are the "light catching the edge"
      // that makes a translucent surface read as a material instead of a tint.
      // A small radius leaves the conversation TEXT recognisable-but-smudged, and
      // that fights the panel's own rows ("blurred and clear at once"). A wider
      // radius turns it into colour and light — the only thing that reads as a
      // surface rather than as a second layer of type.
      glassBlur: "blur(22px) saturate(1.25)",
      sheetBlur: "blur(20px) saturate(1.2)"
    };
    // Blur is painted by a CHILD layer, never by the surface itself: a
    // backdrop-filter on an element that also lives inside a clip-path container
    // gets promoted to its own compositing layer, and in the host's page that
    // promotion put the whole panel underneath the conversation. A child layer
    // keeps the surface's own stacking exactly as it was.
    var GLASS_OK = (function () {
      try {
        return typeof CSS !== "undefined" && CSS.supports
          && (CSS.supports("backdrop-filter", "blur(12px)") || CSS.supports("-webkit-backdrop-filter", "blur(12px)"));
      } catch (e) { return false; }
    })();
    // Two densities: the docked panel is a surface you read in, so it stays
    // denser (70 %); the curtain is a transient sheet over the conversation and
    // the reader is meant to see the page move behind it, so it goes lighter
    // (54 %). Below ~50 % the labels start to fight the blurred text underneath.
    C.glassBg = GLASS_OK
      ? "color-mix(in srgb, var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96)) 80%, transparent)"
      : C.panelBg;
    C.sheetBg = GLASS_OK
      ? "color-mix(in srgb, var(--dsw-alias-bg-base, rgba(24, 28, 36, 0.96)) 46%, transparent)"
      : C.panelBg;
    // The two 1px rim lines: a bright catch on the top edge and a whisper on the
    // bottom one. Dark surfaces need much less white to read the same way.
    var rimInset = function () {
      return isDarkScheme()
        ? "inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(255,255,255,0.05)"
        : "inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(255,255,255,0.35)";
    };
    // The material itself, as a layer that sits behind a surface's content
    // (z-index -1 inside the host surface's own stacking context).
    // Why the blur has to live on a SIBLING (docked panel) or on a surface with no
    // opacity of its own (the curtain):
    //  · an element with `opacity` below 1 becomes a *backdrop root*, so a
    //    backdrop-filter INSIDE it only ever samples that element's own content —
    //    the blur comes out of nothing (that is why the child-layer attempt looked
    //    exactly like no blur at all);
    //  · putting it on the panel itself, inside the clip wrapper, got the panel
    //    promoted to its own compositing layer and pushed under the conversation.
    // A sibling sits outside both problems: it samples the page, and the panel's
    // own translucent fill is painted over it.


    // ---- theme scheme detection (for the panel's 3D inner shadow) ----
    // Prefer a positive dark signal from the OS preference, then DSH's theme
    // attribute/class, then the --dsw-alias-bg-base luminance as a last resort.
    // Failed-open to light so a light card never gets a dark inner shadow by
    // mistake; the caller flips to the white bevel only on a confident dark read.
    function isDarkScheme() {
      try {
        // DSH's authoritative dark marker: <body data-ds-dark-theme> is set when
        // the dark scheme is active (system OR manual). Check it first.
        var body = document.body;
        if (body) {
          if (body.hasAttribute && body.hasAttribute("data-ds-dark-theme")) return true;
          var cls = body.className || "";
          if (/dark|theme-dark/i.test(cls)) return true;
          // each probe is guarded on its own: a stub or a host DOM without
          // getAttribute must not abort the whole read and force the light answer
          if (typeof body.getAttribute === "function") {
            var attr = (body.getAttribute("data-theme") || body.getAttribute("data-color-scheme") || "").toLowerCase();
            if (attr === "dark" || /dark/.test(attr)) return true;
          }
        }
        if (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches) return true;
        if (typeof getComputedStyle === "function") {
          var root = body || document.documentElement;
          var cs = getComputedStyle(root).colorScheme;
          if (typeof cs === "string" && /dark/i.test(cs)) return true;
          var v = getComputedStyle(root).getPropertyValue("--dsw-alias-bg-base");
          var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
          if (m) return (Number(m[1]) + Number(m[2]) + Number(m[3])) < 384;
        }
      } catch (e) {}
      return false;
    }
    // (the inner bevel is gone with the outer shadow's return: the panel now lifts
    // off the conversation with a real shadow of its own — see the panel's style.)

    // ---------- error boundary ----------
    var ErrorBoundary = (function () {
      if (!react.Component) return function (p) { return p.children; };
      function EB(props) {
        this.props = props;
        this.state = { err: null };
      }
      EB.prototype = Object.create(react.Component.prototype);
      EB.prototype.constructor = EB;
      EB.getDerivedStateFromError = function (e) { return { err: e }; };
      EB.prototype.componentDidCatch = function (e) { console.error("[dsh-quick-toc] render error:", e); };
      EB.prototype.render = function () {
        if (this.state.err) {
          var msg = this.state.err && this.state.err.message ? this.state.err.message : String(this.state.err);
          return react_jsx_runtime.jsx("div", {
            style: {
              position: "fixed",
              top: 80,
              right: 16,
              zIndex: Z_ERROR,
              background: "rgba(120,30,30,0.95)",
              border: "1px solid rgba(255,120,120,0.4)",
              color: "#ffdada",
              borderRadius: 8,
              padding: "10px 14px",
              fontSize: 12,
              maxWidth: 340,
              wordBreak: "break-all"
            },
            children: T("error.panel") + msg
          });
        }
        return this.props.children;
      };
      return EB;
    })();

    // ---------- component ----------
    // The bail-out lives in this OUTER component, which deliberately calls NO hooks:
    // a slot occupant can be rendered once without session props and again with them
    // (a remount, a store that binds late), and a guard that returns before/after a
    // different number of hooks makes React abort the whole panel with
    // "Rendered more hooks than during the previous render" (#310). The hooks all
    // live in the body below, which is only ever mounted with complete props.
    // Cross-session hand-off. A host search hit is `{sessionId, snippet}` with no
    // seq, so the panel cannot scroll to it: it switches the session and leaves this
    // request here, and the panel that comes up for that session re-runs the keyword
    // and jumps to the first match it can actually reach. Module scope on purpose —
    // the panel for the new session may be a fresh mount.
    var pendingLocate = null;

    function OutlinePanel(props) {
      if (!props.useChat) {
        console.warn("[dsh-quick-toc] useChat prop missing (requires DSH >= 0.1.5-rc.1)");
        return null;
      }
      return react_jsx_runtime.jsx(OutlinePanelBody, props);
    }

    function OutlinePanelBody(props) {
      // Recent DSH (0.1.5-rc.1): the conversation moved out of the session snapshot —
      // it is now the session-scope `chat` hook (ChatSnapshot: order + nodes
      // map + legacy projection), contributed by dsh-client-ui-chat. Same node
      // shape as before (kind user/assistant-step, location.turn, data.blocks).
      var useChat = props.useChat;
      var order = useChat(function (s) { return s.order; });
      var nodes = useChat(function (s) { return s.nodes; });

      // Whole-log turn index: the host's `turnOutline` projection
      // (@deepseek-ai/dsh-session-turn-outline) names EVERY turn of the session —
      // including turns the paged event window has not loaded yet — with a bounded
      // prompt/response preview and the `turn/start` seq that pages history to it.
      // On a host without that projection the value is undefined and the panel
      // behaves exactly like 0.4.1 (loaded turns only).
      var useProjection = props.useProjection;
      var rawOutline = useProjection ? useProjection("turnOutline") : null;
      // { sessions() } bridge to the host session face, injected by apply().
      // It is a LOOKUP (ctx.get), not a cached reference: the service may be
      // registered after this package loads, and an unloaded provider must not
      // leave a stale handle behind.
      var tocHost = props.tocHost;
      var sessionId = props.sessionId;
      // ---- bookmarks -----------------------------------------------------------
      // Read once per session switch; every mutation writes straight through, so
      // there is no second source of truth to reconcile.
      var _sMarks = react.useState(function () { return bookmarksOf(props.sessionId); });
      var marks = _sMarks[0];
      var setMarks = _sMarks[1];
      react.useEffect(function () {
        setMarks(bookmarksOf(props.sessionId));
      }, [props.sessionId]);
      var markSet = (function () {
        var m = {};
        for (var i = 0; i < marks.length; i++) if (marks[i] && marks[i].key) m[marks[i].key + "#" + (marks[i].idx === undefined ? 0 : marks[i].idx)] = true;
        return m;
      })();
      var isMarked = function (key, idx) { return !!markSet[key + "#" + (idx === undefined ? 0 : idx)]; };
      var toggleMark = function (key, idx, title, level) {
        if (!key) return;
        var id = key + "#" + (idx === undefined ? 0 : idx);
        var next = [];
        var found = false;
        for (var i = 0; i < marks.length; i++) {
          var e = marks[i];
          if (!e) continue;
          if (e.key + "#" + (e.idx === undefined ? 0 : e.idx) === id) { found = true; continue; }
          next.push(e);
        }
        if (!found) next.push({ key: key, idx: idx === undefined ? 0 : idx, title: title || "", level: level || 1, at: Date.now() });
        setMarks(next);
        writeBookmarks(props.sessionId, next);
      };
      // The bookmark list reuses the outline renderer: entries become ordinary rows
      // (same look, same jump, same hover/end control), so "only bookmarks" needs no
      // second view — just a different array of groups to draw.
      var _sOnlyMarks = react.useState(false);
      var onlyMarks = _sOnlyMarks[0];
      var setOnlyMarks = _sOnlyMarks[1];
      var toggleOnlyMarks = function () { setOnlyMarks(!onlyMarks); };
      var hostSessions = function () {
        if (!tocHost || typeof tocHost.sessions !== "function") return null;
        try {
          return tocHost.sessions();
        } catch (e) {
          return null;
        }
      };
      // { uiWorkspace() } bridge: the workspace-navigation service that switches sessions on
      // the alpha (`uiWorkspace.openSession(target)`); rc.2 has no such service and switches
      // through `sessions.open`. Same lookup discipline as the session bridge.
      var hostUiWorkspace = function () {
        if (!tocHost || typeof tocHost.uiWorkspace !== "function") return null;
        try {
          return tocHost.uiWorkspace();
        } catch (e) {
          return null;
        }
      };
      // Which stage of the bridge is actually ready — reported once at mount so a
      // missing jump loader can be diagnosed from the console instead of guessed.
      // Past "the loader exists" the PAGE STATE is what decides whether a jump can do
      // anything: a window the host considers complete (hasMore false) or one whose
      // base already covers the target makes loadThrough resolve without loading, and
      // from the outline that is indistinguishable from "loading stopped working".
      var jumpLoaderState = function () {
        var sessions = hostSessions();
        if (!sessions) return "no-sessions-service";
        if (typeof sessions.binding !== "function") return "no-binding-api";
        var binding = null;
        try {
          binding = sessions.binding(sessionId);
        } catch (e) {
          return "binding-threw";
        }
        var face = binding && binding.session;
        if (!face) return "no-binding-for-session";
        if (typeof face.loadThrough !== "function") return "no-loadThrough";
        return "ready(open=" + String(face.openState) + ",hasMore=" + String(face.hasMore)
          + ",baseSeq=" + String(face.baseSeq) + ")";
      };

      // Structural narrowing of that projection (its value crosses the wire):
      // `turn` and `seq` are load-bearing — an entry without them cannot be
      // shown or jumped to — while the previews are decorative and degrade to "".
      var outlineTurns = react.useMemo(function () {
        var list = Array.isArray(rawOutline) ? rawOutline
          : (rawOutline && Array.isArray(rawOutline.turns) ? rawOutline.turns : null);
        if (!list) return null; // projection unavailable: loaded turns only
        var out = [];
        for (var i = 0; i < list.length; i++) {
          var e = list[i];
          if (!e || typeof e !== "object") continue;
          if (typeof e.turn !== "number" || !isFinite(e.turn) || e.turn < 0) continue;
          if (typeof e.seq !== "number" || !isFinite(e.seq) || e.seq < 0) continue;
          out.push({
            turn: e.turn,
            seq: e.seq,
            prompt: typeof e.prompt === "string" ? e.prompt : "",
            response: typeof e.response === "string" ? e.response : ""
          });
        }
        return out;
      }, [rawOutline]);

      // ---- hooks (ALL before any conditional return) ----
      // collapsed by default; user expands via the edge handle (default dock: left)
      var _s1 = react.useState(false);
      var open = _s1[0];
      var setOpen = _s1[1];

      // conversation area measurement
      var _s2 = react.useState(null);
      var viewport = _s2[0];
      var setViewport = _s2[1];
      // how much room the conversation column itself has (the thing a docked panel
      // squeezes); 0 while it has not been measured yet, which never counts as narrow
      var convWidth = viewport ? Math.max(0, window.innerWidth - viewport.left - viewport.right) : 0;
      var narrowWindow = convWidth > 0 && convWidth < NARROW_CONV_W;
      react.useEffect(function () {
        // Self-healing, because the layout AROUND the conversation can change without
        // a resize: the host's own controls move that column about (measured in a real
        // browser: 40px of margin-left on the centre column shifted the scroller's
        // rect, no window resize was involved, and the plugin followed on this beat).
        // A stale rect parks the panel — and its collapse handle — on a line that no
        // longer exists, which reads as "the panel cannot be closed any more". The
        // observer is re-attached whenever the host swaps the scroller node out.
        var observed = null;
        var obs = null;
        var publish = function (next) {
          // the observer fires often; publishing an identical box would re-render
          // the whole list for nothing
          setViewport(function (prev) {
            if (prev &&
              Math.abs(prev.left - next.left) < 1 && Math.abs(prev.right - next.right) < 1 &&
              Math.abs(prev.top - next.top) < 1 && Math.abs(prev.height - next.height) < 1) {
              return prev;
            }
            return next;
          });
        };
        var compute = function () {
          var sp = document.querySelector("[data-conversation-scroll]");
          if (!sp) return;
          if (sp !== observed) { // a replaced scroller: the old observation is worthless
            observed = sp;
            if (obs) obs.disconnect();
            if (typeof ResizeObserver !== "undefined") {
              obs = new ResizeObserver(function () { compute(); });
              obs.observe(sp);
            }
          }
          var r = sp.getBoundingClientRect();
          publish({ left: r.left, right: window.innerWidth - r.right, top: r.top, height: r.height });
        };
        compute();
        window.addEventListener("resize", compute);
        var beat = setInterval(compute, 500);
        return function () {
          window.removeEventListener("resize", compute);
          clearInterval(beat);
          if (obs) obs.disconnect();
        };
      }, []);

      // dock side: 'left' | 'right' (the store owns persistence, legacy-key migration
      // and the default; the panel keeps a live copy so drags stay instant)
      var _s3 = react.useState(function () { return prefsStore.get().dock; });
      var dock = _s3[0];
      var setDock = _s3[1];
      var toggleDock = function () {
        setDock(dock === "right" ? "left" : "right");
      };

      // vertical drag offset (the store owns the key and the legacy-key migration)
      var _s4 = react.useState(function () { return prefsStore.get().y; });
      var panelY = _s4[0];
      var setPanelY = _s4[1];
      var handleRef = react.useRef(null);      // panel top drag bar
      var edgeRef = react.useRef(null);        // edge collapse handle
      var sheetHandleRef = react.useRef(null); // curtain handle along the top edge

      // handle reveal: after the panel fully slides away, the handle fades+pops in
      var _s5 = react.useState(false);
      var handleShown = _s5[0];
      var setHandleShown = _s5[1];
      // ...and it is NOT unmounted the instant it is clicked: the collapse-side handle
      // used to disappear on the click's own frame, which read as a hard cut. It stays
      // mounted for the length of its fade-out and only then leaves the tree.
      var _s5b = react.useState(false);
      var edgeGone = _s5b[0];
      var setEdgeGone = _s5b[1];
      // ...and the panel itself waits for it: clicking the edge handle used to start the
      // panel's slide on the same frame, so the two crossed over and the panel looked
      // like it came out before the handle had gone in. While `edgeLeaving` is set the
      // panel's transition is delayed, so the handle slips home first and only then does
      // the panel slide out. (Its inline geometry is the open one from the first frame —
      // only the animation is held back — so nothing else has to move.)
      var _s5c = react.useState(false);
      var edgeLeaving = _s5c[0];
      var setEdgeLeaving = _s5c[1];
      var openFromEdge = function () {
        if (open) return;
        setEdgeLeaving(true);
        armRestore("dock");   // the position the reader closed the panel at, if any
        setOpen(true);
      };
      react.useEffect(function () {
        if (!edgeLeaving) return;
        var t = setTimeout(function () { setEdgeLeaving(false); }, EDGE_OUT_MS);
        return function () { clearTimeout(t); };
      }, [edgeLeaving]);
      react.useEffect(function () {
        if (!open) {
          setHandleShown(false);
          setEdgeGone(false);
          var t = setTimeout(function () { setHandleShown(true); }, 300); // right after the panel slides away
          return function () { clearTimeout(t); };
        }
        setHandleShown(false);
        var t2 = setTimeout(function () { setEdgeGone(true); }, EDGE_OUT_MS + 30); // the fade-out, then unmount
        return function () { clearTimeout(t2); };
      }, [open]);
      // panel hover: clear when mouse inside, transparent when outside
      var _s6 = react.useState(false);
      var hovered = _s6[0];
      var setHovered = _s6[1];

      // panel size (the store owns the keys; width 0 = the panel default, height 0 = auto)
      var _s7 = react.useState(function () { return prefsStore.get().w || PANEL_WIDTH; });
      var panelW = _s7[0];
      var setPanelW = _s7[1];
      var _s8 = react.useState(function () { return prefsStore.get().h; });
      var panelH = _s8[0];
      var setPanelH = _s8[1];

      // ---- heading level filter (the store owns the key and the legacy migration) ----
      // An arbitrary SET of levels, not a "show up to N" prefix: every chip is an
      // independent on/off switch, so H1 + H3 without H2 is a valid view. Turning
      // the last remaining level off restores all six (the panel is never empty).
      var ALL_LEVELS = LEVELS_ALL;
      var _sLv = react.useState(function () { return prefsStore.get().levels.slice(); });
      var levels = _sLv[0];
      var setLevels = _sLv[1];
      var levelSet = react.useMemo(function () {
        var m = {};
        for (var i = 0; i < levels.length; i++) m[levels[i]] = true;
        return m;
      }, [levels]);
      var toggleLevel = function (lv) {
        var next;
        if (levelSet[lv]) {
          next = levels.filter(function (x) { return x !== lv; });
          if (next.length === 0) next = ALL_LEVELS.slice(); // never leave the panel empty
        } else {
          next = ALL_LEVELS.filter(function (x) { return x === lv || levelSet[x]; });
        }
        setLevels(next);
      };

      // (the heading-level picker popup is gone with the toolbar's level button:
      // the levels are a setting, and the settings button lands on that card row)


      // ---- pagination: show the latest N groups; scrolling to the top loads older ----
      var PAGE_SIZE = 6;
      var _s9 = react.useState(PAGE_SIZE);
      var visibleCount = _s9[0];
      var setVisibleCount = _s9[1];
      var listRef = react.useRef(null);
      var panelRootRef = react.useRef(null); // the panel box itself (for its live height)
      var didInitScroll = react.useRef(false);
      var outlineTouchRef = react.useRef(0); // last time the user touched the outline
      // A scroll the panel performs itself (follow, reveal, open landing) stamps
      // this first, so the scroll event it causes is not mistaken for a reader
      // gesture (which would quiet the follow for 1.5s after every step it takes).
      var programScrollRef = react.useRef(0);
      var markProgramScroll = function (ms) {
        programScrollRef.current = Date.now() + (ms || 250);
      };
      var lastScrollTopRef = react.useRef(0);
      // One page per ARRIVAL at the top: set when that page was asked for (by the
      // scroll's rising edge or by a wheel tick) and cleared once the list leaves the
      // top. Sitting at the top used to ask again on every wheel tick.
      var topLoadRef = react.useRef(false);
      // Set when the top asked the host for a page: the reveal waits for that page to
      // land instead of showing rows whose history is not here yet (see the effect
      // below the `groups` memo).
      var pendingRevealRef = react.useRef(false);
      var lastHostClickRef = react.useRef(0); // throttle for the "load earlier" click
      // Auto-load bookkeeping (see the paging block): at most one pull in flight, a beat
      // between pulls, and a per-gesture budget so a runaway loop can never swallow the
      // whole log. The switch itself is mirrored into a ref because a scheduled retry
      // fires from an older render's closure.
      var pullBusyRef = react.useRef(false);
      var autoTimerRef = react.useRef(null);
      var autoBurstRef = react.useRef(0);
      var autoBusyRef = react.useRef(0);
      var autoWatchRef = react.useRef(null);   // did the pull we started actually land? (fallback click)
      var autoProbeRef = react.useRef(0);      // throttle for the on-scroll approach probe
      var autoStampRef = react.useRef(0);
      var autoGestureRef = react.useRef(0);    // last REAL reader gesture on the outline list
      var autoLoadRef = react.useRef(true);
      var panelVisibleRef = react.useRef(true);
      // A collapse keeps the geometry it started with: the host re-measures the
      // conversation area while our panel is sliding away, and reading the new numbers
      // live moves the line the panel tucks into — it then settles somewhere other than
      // the line it slid out from. While a collapse runs, the edge it aims at is frozen.
      var geoOpenRef = react.useRef(null);
      var geoHoldRef = react.useRef(0);
      var geoSnapRef = react.useRef(null);
      // The reader's place in the outline: sampled by the scroll handler and right
      // before any change of our own, restored in a LAYOUT effect (see the paging
      // block). `anchorHintRef` remembers where the visible boundary was, so finding it
      // again stays cheap on a list with hundreds of groups.
      var anchorRef = react.useRef(null);
      var anchorHintRef = react.useRef(0);
      // one confirmation loop at a time, cancelled on unmount (see confirmPlace)
      var keepPlaceRafRef = react.useRef(null);

      // ---- "back to the newest row" button ------------------------------------
      // The list can be scrolled far up into history (that is the whole point of
      // paging), and the newest turns are then a long scroll away. The button
      // appears whenever the list is NOT parked at its bottom and disappears once it
      // is. `atBottomRef` mirrors the state so the scroll handler can tell "changed"
      // from "same value" without depending on a stale render closure.
      var _sAtBottom = react.useState(true);
      var atBottom = _sAtBottom[0];
      var setAtBottom = _sAtBottom[1];
      var atBottomRef = react.useRef(true);
      // a few px of slack: scrollTop is fractional and sub-pixel remainders are
      // normal at the end of a smooth scroll
      var syncAtBottom = function (el) {
        if (!el) return;
        var max = el.scrollHeight - el.clientHeight;
        var next = max <= 4 || el.scrollTop >= max - 4;
        if (next !== atBottomRef.current) {
          atBottomRef.current = next;
          setAtBottom(next);
        }
      };
      var scrollToBottom = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        outlineTouchRef.current = Date.now();
        hoverEnd(true);
        var el = listRef.current;
        if (!el) return;
        // optimistic: the list is on its way to the newest row, so the button starts
        // fading at once; if the user interrupts the scroll the handler brings it back
        atBottomRef.current = true;
        setAtBottom(true);
        if (typeof el.scrollTo === "function") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        else el.scrollTop = el.scrollHeight;
      };

      // ---- "back to where I was when I closed this" ---------------------------
      // The outline re-centres itself on the turn being read (the follow), and opening a surface
      // lands on that turn — so a reader who had scrolled the outline somewhere of their own
      // accord finds it somewhere else afterwards, with no way back. The memory is taken AT
      // CLOSE TIME and kept PER SURFACE (the docked panel and the curtain are different shapes
      // and are left at different rows): closing the panel remembers the panel's row, closing
      // the curtain remembers the curtain's, and opening one of them arms a one-shot button in
      // the top-right corner FOR THAT SURFACE — the two memories are stored apart and can never
      // overwrite each other. Using the button — or simply scrolling back there yourself —
      // consumes that surface's memory and fades the button out, and nothing is remembered
      // again until the next close.
      //
      // What is remembered is the ROW that sat at the top AND where it sat, not a bare pixel
      // offset: the same list is re-laid out between close and open (widths, curtain handoff,
      // turns that finish loading), so an offset alone would drift off the row the reader was
      // actually looking at — but the row alone is not enough either. At the bottom of the list
      // the row on the top edge is usually CLIPPED (its own top sits above the list's), and
      // measuring "how far is that row from the top" against 0 made the button light up the
      // moment the reader reopened a list they had left at the bottom — and then walk them up by
      // that clipping distance. Comparing the row's offset NOW with the offset it had when they
      // left answers the real question ("is this a different place?"), and with zero drift
      // nothing is offered and nothing moves.
      var closedPosRef = react.useRef({ dock: null, sheet: null }); // recorded at close time
      var livePosRef = react.useRef({ dock: null, sheet: null });   // armed when that surface opens
      var _sRestore = react.useState(0);
      var setRestoreTick = _sRestore[1];
      // Which surface the reader is looking at right now: the button speaks for that one, and
      // only that one's memory is ever spent.
      var surfaceNow = function () { return sheetOpen ? "sheet" : "dock"; };
      var liveTgt = function () { return livePosRef.current[surfaceNow()]; };
      var spendRestore = function () {
        var s = surfaceNow();
        if (livePosRef.current[s] === null) return;
        livePosRef.current[s] = null;
        setRestoreTick(function (n) { return n + 1; });   // the button fades out
      };
      var noteClosed = function (which) {
        var el = listRef.current;
        if (!el) return;
        var a = anchorAt(el);                     // the row at the top of the list right now
        // `a.top` is already relative to the list box (see anchorAt); `off` is kept
        // in that same frame so `restoreDrift` compares like with like
        closedPosRef.current[which] = a
          ? { idx: a.idx, off: a.top }
          : null;
      };
      var armRestore = function (which) {
        var m = closedPosRef.current[which];
        closedPosRef.current[which] = null;        // one shot: this open consumes it
        livePosRef.current[which] = (m && m.idx !== undefined) ? m : null;
        if (m && m.idx !== undefined) {
          // let the restore win over the follow for a moment: otherwise the follow re-aligns
          // the READING row the instant the panel is back and eats the memory
          outlineTouchRef.current = Date.now();
        }
        setRestoreTick(function (n) { return n + 1; });
      };
      // How far that row has drifted from where the reader left it (0 = still the same place)
      var restoreDrift = function (el) {
        var tgt = liveTgt();
        if (!el || !tgt) return null;
        var node = el.querySelector('[data-group-idx="' + tgt.idx + '"]');
        if (!node) return null;                    // that row is gone: nothing to go back to
        return (node.getBoundingClientRect().top - el.getBoundingClientRect().top) - tgt.off;
      };
      var awayFromRestore = function (el) {
        var d = restoreDrift(el);
        return d !== null && Math.abs(d) > 40;
      };
      var syncBackBtn = function (el) {
        var d = restoreDrift(el);
        // the reader brought the row back to where it was by hand: that is the same as using it
        if (d !== null && Math.abs(d) <= 40) spendRestore();
      };
      var backToBrowse = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        outlineTouchRef.current = Date.now();
        hoverEnd(true);
        var el = listRef.current;
        var tgt = liveTgt();
        if (!el || !tgt) return;
        var node = el.querySelector('[data-group-idx="' + tgt.idx + '"]');
        if (node) {
          // put that row back where it SAT (not necessarily at the top): a row the reader left
          // clipped by 120px goes home clipped by 120px, so the view lands exactly where it was
          var d = ((node.getBoundingClientRect().top - el.getBoundingClientRect().top) - tgt.off) / liveZoom();
          if (Math.abs(d) > 0.5) el.scrollTop = el.scrollTop + d;
        }
        syncAtBottom(el);
        spendRestore();
      };
      // The button floats over the LIST, so it has to clear whatever chrome sits above the
      // list — and that chrome differs between the docked panel (grip bar + header row, plus
      // the search row when open) and the curtain (its own toolbar). Measuring where the list
      // actually begins is exact for both, and stays right if the chrome changes height.
      var _sListTop = react.useState(0);
      var listTop = _sListTop[0];
      var setListTop = _sListTop[1];
      react.useLayoutEffect(function () {
        var root = panelRootRef.current;
        var el = listRef.current;
        if (!root || !el || !root.getBoundingClientRect || !el.getBoundingClientRect) return;
        var top = Math.round(el.getBoundingClientRect().top - root.getBoundingClientRect().top);
        if (top > 0 && top !== listTop) setListTop(top);
      });

      // ---- "scroll up to load earlier messages" hint (search mode) -----------
      // Armed by a search when older history is still reachable; dismissed the
      // moment the reader scrolls up (which is when the older page starts loading,
      // so the hint has done its job). "" | "more" | "oldest"
      var _sHint = react.useState("");
      var hint = _sHint[0];
      var setHint = _sHint[1];

      // ---- transient edge banner (outline mode) ------------------------------
      // Reaching either end of the outline flashes a short bar over the bottom of
      // the list: fade in, hold a few seconds, fade out. Deliberately NOT the same
      // element as the search hint above (which stays until the reader acts).
      var _sToast = react.useState(null);
      var toast = _sToast[0];
      var setToast = _sToast[1];
      var toastTimersRef = react.useRef({ hold: null, out: null });
      // A sticky banner stays until clearBanner() — the wait for a far turn in a
      // long session is not a 2.6-second event. Ordinary banners still fade on their own.
      var showBanner = function (text, sticky) {
        if (toastTimersRef.current.hold) { clearTimeout(toastTimersRef.current.hold); toastTimersRef.current.hold = null; }
        if (toastTimersRef.current.out) { clearTimeout(toastTimersRef.current.out); toastTimersRef.current.out = null; }
        setToast({ text: text, closing: false });
        if (sticky) return;
        toastTimersRef.current.hold = setTimeout(function () {
          setToast(function (cur) { return cur === null ? null : { text: cur.text, closing: true }; });
          toastTimersRef.current.out = setTimeout(function () { setToast(null); }, 460);
        }, 2600);
      };
      var clearBanner = function () {
        if (toastTimersRef.current.hold) { clearTimeout(toastTimersRef.current.hold); toastTimersRef.current.hold = null; }
        if (toastTimersRef.current.out) clearTimeout(toastTimersRef.current.out);
        setToast(function (cur) { return cur === null ? null : { text: cur.text, closing: true }; });
        toastTimersRef.current.out = setTimeout(function () { setToast(null); }, 460);
      };

      // ---- hover preview card -------------------------------------------------
      // Hovering an outline/result row opens a card with the section's opening
      // lines; it lives in the body portal so the scrolling list cannot clip it.
      var _sHov = react.useState(null);
      var hoverCard = _sHov[0];
      var setHoverCard = _sHov[1];
      var _sHovOut = react.useState(false);
      var hoverClosing = _sHovOut[0];
      var setHoverClosing = _sHovOut[1];
      var hoverTimerRef = react.useRef(null);
      var hoverCloseTimerRef = react.useRef(null);
      // The card carries the pin button, so the pointer has to be able to travel from the
      // row onto the card without the card fading on the way. Leaving a row therefore only
      // ARMS the close; the card's own mouseenter disarms it, and the fade starts after a
      // grace period that a crossing pointer fits into.
      var HOVER_GRACE_MS = 260;
      var hoverGraceTimerRef = react.useRef(null);
      var disarmHoverClose = function () {
        if (hoverGraceTimerRef.current) { clearTimeout(hoverGraceTimerRef.current); hoverGraceTimerRef.current = null; }
        if (hoverCloseTimerRef.current) { clearTimeout(hoverCloseTimerRef.current); hoverCloseTimerRef.current = null; }
        setHoverClosing(false);
      };
      var hoverStart = function (info, el) {
        // the hover card is a preference: off means it never opens (the outline rows
        // themselves keep their hover tint)
        if (!prefsStore.get().hover) return;
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = setTimeout(function () {
          var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
          if (!r || r.width <= 0) return;
          disarmHoverClose();
          setHoverCard({
            title: info.title,
            sub: info.sub,
            preview: info.preview,
            meta: info.meta,
            ghost: info.ghost,
            top: r.top,
            left: r.left,
            right: r.right,
            // the row this card describes: pinning keeps it, and the menu labels itself from it
            key: info.key,
            idx: info.idx
          });
        }, 260);
      };
      // leaving fades the card out instead of dropping it on the next frame — but only
      // after a grace period, because the card carries the pin and the pointer has to be
      // able to travel from the row onto it (an immediate fade made the pin unreachable).
      var hoverEnd = function (immediate) {
        if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
        if (hoverGraceTimerRef.current) clearTimeout(hoverGraceTimerRef.current);
        if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
        var grace = immediate ? 0 : HOVER_GRACE_MS;
        hoverGraceTimerRef.current = setTimeout(function () {
          hoverGraceTimerRef.current = null;
          setHoverClosing(true);
          hoverCloseTimerRef.current = setTimeout(function () {
            hoverCloseTimerRef.current = null;
            setHoverCard(null);
            setHoverClosing(false);
          }, 240);
        }, grace);
      };

      // ---- pinned preview + the row menu (0.8.0) --------------------------------
      // Pinning freezes one card where it is, so the pointer can move on and a second
      // row can be hovered next to it: two previews read side by side. One pin at a
      // time — pinning another row replaces it (the newest pin is the one that stays).
      var _sPin = react.useState(null);
      var pinnedCard = _sPin[0];
      var setPinnedCard = _sPin[1];
      var pinFromCard = function (card, opts) {
        if (!card) return;
        if (pinCloseTimerRef.current) { clearTimeout(pinCloseTimerRef.current); pinCloseTimerRef.current = null; }
        setPinnedClosing(false);
        setPinnedCard({
          title: card.title,
          sub: card.sub,
          preview: card.preview,
          meta: card.meta,
          ghost: card.ghost,
          key: card.key,
          top: card.top,
          left: card.left,
          right: card.right,
          // adopting the card that is already on screen must not re-play its entrance
          // animation, or pinning would blink the very card the reader is looking at
          fresh: !!(opts && opts.fresh)
        });
        // the card the reader is looking at BECOMES the pinned one: the hover card is
        // dropped in the same frame, so pinning never moves what is on screen
        if (hoverCloseTimerRef.current) { clearTimeout(hoverCloseTimerRef.current); hoverCloseTimerRef.current = null; }
        setHoverClosing(false);
        setHoverCard(null);
      };
      // The pinned card STAYS where it was put: scrolling the outline leaves it alone.
      // Dropping it runs the same fade the hover card uses, so nothing ever pops out.
      var _sPinClose = react.useState(false);
      var pinnedClosing = _sPinClose[0];
      var setPinnedClosing = _sPinClose[1];
      var pinCloseTimerRef = react.useRef(null);
      var unpinCard = function () {
        if (!pinnedCard || pinCloseTimerRef.current) return;
        setPinnedClosing(true);
        pinCloseTimerRef.current = setTimeout(function () {
          pinCloseTimerRef.current = null;
          setPinnedCard(null);
          setPinnedClosing(false);
        }, 180);
      };
      // the pinned card measures itself so the second card can be placed against it
      var pinnedRef = react.useRef(null);
      // the card keeps the row it describes, so the menu can say pin/unpin for it
      var isPinned = function (key) { return !!pinnedCard && !!key && pinnedCard.key === key; };

      // A right-click on an outline row opens a small menu instead of the browser's:
      // pin/unpin this row's preview and jump to the end of its section.
      var _sMenu = react.useState(null);
      var rowMenu = _sMenu[0];
      var setRowMenu = _sMenu[1];
      // the menu closes through a short fade like every other card
      var _sMenuClose = react.useState(false);
      var menuClosing = _sMenuClose[0];
      var setMenuClosing = _sMenuClose[1];
      var menuCloseTimerRef = react.useRef(null);
      // "已复制": the two copy entries write to the clipboard and used to close the
      // menu with no other trace, so there was no way to tell a copy from a misfire
      // (or the two entries apart). The label confirms it for a beat before the fade.
      var _sCopied = react.useState(null);
      var copiedId = _sCopied[0];
      var setCopiedId = _sCopied[1];
      var copyTimerRef = react.useRef(null);
      // Show the confirmation, then let the menu close on its own short fade.
      var flashCopied = function (id) {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        setCopiedId(id);
        copyTimerRef.current = setTimeout(function () {
          copyTimerRef.current = null;
          setCopiedId(null);
          closeRowMenu();
        }, 420);
      };
      var openRowMenu = function (e, info, key, idx) {
        if (e && e.preventDefault) e.preventDefault();
        if (e && e.stopPropagation) e.stopPropagation();
        if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
        setCopiedId(null);
        var x = e && typeof e.clientX === "number" ? e.clientX : 0;
        var y = e && typeof e.clientY === "number" ? e.clientY : 0;
        if (menuCloseTimerRef.current) { clearTimeout(menuCloseTimerRef.current); menuCloseTimerRef.current = null; }
        setMenuClosing(false);
        // pinning from the menu puts the card where the row is, not under the pointer
        var rect = e && e.currentTarget && e.currentTarget.getBoundingClientRect ? e.currentTarget.getBoundingClientRect() : null;
        setRowMenu({
          x: x,
          y: y,
          info: info,
          key: key,
          idx: idx,
          rowTop: rect ? rect.top : undefined,
          rowLeft: rect ? rect.left : undefined,
          rowRight: rect ? rect.right : undefined
        });
      };
      var closeRowMenu = function () {
        if (!rowMenu || menuCloseTimerRef.current) return;
        setMenuClosing(true);
        menuCloseTimerRef.current = setTimeout(function () {
          menuCloseTimerRef.current = null;
          setRowMenu(null);
          setMenuClosing(false);
        }, 150);
      };
      // Esc / a click anywhere else closes the menu and drops the pin; a pinned card
      // also goes away when the panel closes or the surface switches (below).
      // The listeners are bound ONCE and read the live state through a ref: when they were
      // re-bound on every state change the registered closure ran one step behind (Esc
      // closed the menu a second time and never reached the pin).
      var latestPin = react.useRef({});
      latestPin.current = {
        pinned: !!pinnedCard,
        menu: !!rowMenu,
        unpin: unpinCard,
        closeMenu: closeRowMenu
      };
      react.useEffect(function () {
        var onDown = function (ev) {
          var L = latestPin.current;
          if (!L.pinned && !L.menu) return;
          // a right-click is how the row menu opens: it must not drop the pin the reader
          // is comparing against
          if (ev.button === 2) return;
          var t = ev.target;
          if (t && t.closest && (t.closest("[data-dqt-pin]") || t.closest("[data-dqt-menu]"))) return;
          L.closeMenu();
          if (L.pinned && t && t.closest && t.closest("[data-dqt-pinned]")) return;
          L.unpin();
        };
        var onKey = function (ev) {
          var L = latestPin.current;
          if (ev.key !== "Escape") return;
          // Esc takes the menu first, then the pin; only when neither is up does it
          // reach the panel's own handler and close the panel.
          if (L.menu) { L.closeMenu(); ev.stopPropagation(); ev.preventDefault(); return; }
          if (L.pinned) { L.unpin(); ev.stopPropagation(); ev.preventDefault(); }
        };
        document.addEventListener("mousedown", onDown, true);
        document.addEventListener("keydown", onKey, true);
        return function () {
          document.removeEventListener("mousedown", onDown, true);
          document.removeEventListener("keydown", onKey, true);
        };
      }, []);
      // a pinned card belongs to the surface it was pinned on: closing the panel or
      // switching between the panel and the curtain drops it (through the same fade).
      // These act on the TRANSITION only — a plain re-run must never touch a live pin.
      var wasOpenRef = react.useRef(open);
      react.useEffect(function () {
        if (wasOpenRef.current === open) return;
        wasOpenRef.current = open;
        if (!open) unpinCard();
      }, [open]);
      var wasSheetRef = react.useRef(sheetOpen);
      react.useEffect(function () {
        if (wasSheetRef.current === sheetOpen) return;
        wasSheetRef.current = sheetOpen;
        unpinCard();
      }, [sheetOpen]);

      // ---- the outline belongs to the CHAT view only: when the center column
      // switches to another view (trajectory / context / plugin views), fade the
      // panel and its collapsed handle out. Polled lightly because view switches
      // are user clicks and the tab DOM is remounted on session/view changes.
      var _sView = react.useState(true);
      var chatViewActive = _sView[0];
      var setChatViewActive = _sView[1];
      var chatViewRef = react.useRef(true);
      // True briefly after a view switch: lets the fade use its own fast
      // transition instead of the slower dock/collapse one.
      var _sFade = react.useState(false);
      var viewFading = _sFade[0];
      var setViewFading = _sFade[1];
      var viewFadeTimerRef = react.useRef(null);
      react.useEffect(function () {
        var detect = function () {
          var v = isChatViewActive();
          if (v !== chatViewRef.current) {
            chatViewRef.current = v;
            setChatViewActive(v);
            setViewFading(true);
            if (viewFadeTimerRef.current) clearTimeout(viewFadeTimerRef.current);
            viewFadeTimerRef.current = setTimeout(function () { setViewFading(false); }, 380);
          }
        };
        detect();
        var timer = setInterval(detect, 120);
        return function () {
          clearInterval(timer);
          if (viewFadeTimerRef.current) clearTimeout(viewFadeTimerRef.current);
        };
      }, []);

      // ---- questions-only view ------------------------------------------------
      // A second way to read a long session: keep every turn's header (time + the
      // prompt) and drop the heading rows. The switch is a cross-fade, not a swap:
      // the list fades out, the mode changes while it is invisible, then it fades
      // back in — the two lists never blend into each other mid-swap. Session-local
      // on purpose (a reading mode, like the open search box, not a stored
      // preference).
      var _sQ = react.useState(false);
      var questionsOnly = _sQ[0];
      var setQuestionsOnly = _sQ[1];
      var _sQF = react.useState("idle"); // "idle" | "out" | "in"
      var listFade = _sQF[0];
      var setListFade = _sQF[1];
      var listFadeTimers = react.useRef({ out: null, in: null });
      react.useEffect(function () {
        return function () {
          if (listFadeTimers.current.out) clearTimeout(listFadeTimers.current.out);
          if (listFadeTimers.current.in) clearTimeout(listFadeTimers.current.in);
        };
      }, []);

      // ---- keyboard navigation -------------------------------------------------
      // The list is a real widget: ↑/↓ walk its rows in visual order, Home/End jump
      // to the ends, Enter activates the row under the cursor (each row keeps its own
      // click semantics — jump / page-in / switch session), Esc collapses the panel.
      // The cursor is a keyboard artefact, NOT the reading position: the blue box
      // follows the conversation, this outline follows the keys, and they may sit on
      // different rows. -1 = no cursor (nothing is painted).
      var _sNav = react.useState(-1);
      var navIdx = _sNav[0];
      var setNavIdx = _sNav[1];
      // Polite live region: match stepping, result counts and cursor moves are
      // announced for screen readers (and read out by any a11y layer the host adds).
      var _sLive = react.useState("");
      var liveText = _sLive[0];
      var setLiveText = _sLive[1];

      // ---- full-width sheet ("幕布") -------------------------------------------
      // The same panel content, dropped from the top of the conversation area at full
      // width. It REPLACES the docked panel while open (the list keeps its ref, so
      // scrolling, page-in, the keyboard cursor and the hover card all keep working
      // against one element, not two).
      var _sSheet = react.useState(false);
      var sheetOpen = _sSheet[0];
      var setSheetOpen = _sSheet[1];
      var sheetRef = react.useRef(null);
      var sheetTimerRef = react.useRef(null);
      // Handing the docked panel over to the curtain. They are ONE list — while the
      // curtain is down the panel element IS the curtain's content — so switching
      // surfaces used to make the panel teleport: gone from the dock on the way
      // down, popping straight back in when the curtain retracted. The reader read
      // that as a flash. Now the panel always travels the way it always does:
      // while it is "aside" it renders at its collapsed spot and the existing
      // left/clip transition does the moving — it slides home just before the
      // curtain drops ("tuck"), and slides back in just after the curtain is gone
      // ("return") instead of popping into place.
      //   "tuck"   panel sliding home BEFORE the curtain opens (state must persist)
      //   "return" panel sliding back in AFTER the curtain closed (one painted frame)
      var _sAside = react.useState(null);
      var panelAside = _sAside[0];
      var setPanelAside = _sAside[1];
      // The outer halo may only relax to its full bleed once a slide has LANDED. Riding
      // the same transition let the shadow reach past the panel's own (still clipped)
      // edge during an expansion, which reads as a frame appearing before the surface.
      // Declared up here with the other hooks so an early "nothing to show" return never
      // changes the hook count.
      var lastLineRef = react.useRef(null);
      var _sShadowSettled = react.useState(true);
      var shadowSettled = _sShadowSettled[0];
      var setShadowSettled = _sShadowSettled[1];
      var geoOpenNow = open && !panelAside;
      react.useEffect(function () {
        if (!geoOpenNow) { setShadowSettled(false); return undefined; }
        var t = setTimeout(function () { setShadowSettled(true); }, 640);
        return function () { clearTimeout(t); };
      }, [geoOpenNow]);
      // The curtain hangs from just BELOW the centre column's view tabs (对话 / 轨迹 /
      // 上下文), not from the top of the scroll container: when those tabs live inside
      // that container, viewport.top sits above them and the curtain would cover them.
      // Both edges of that strip are kept: the curtain hangs from its BOTTOM line, and
      // the curtain handle sits INSIDE the strip with its own bottom on that same line
      // (that band is host chrome, so no conversation text can ever run under it —
      // which is exactly what made the handle unreadable when it hung below the line).
      // Measured when the conversation is (re)measured, not on every render —
      // getBoundingClientRect is a layout read.
      var _sSheetTop = react.useState(null);
      var sheetStrip = _sSheetTop[0]; // { top, bottom } | null
      var setSheetTop = _sSheetTop[1];
      // The curtain handle is held in the tree for DROP_OUT_MS after the curtain starts
      // opening, so its press-flat is actually seen (the curtain opens and would
      // otherwise unmount it in the same commit).
      var _sDropGone = react.useState(false);
      var sheetHandleGone = _sDropGone[0];
      var setSheetHandleGone = _sDropGone[1];
      // the droplet's click may defer the curtain until its press has played (see the
      // handle's onClick): one timer, always cancelled before being re-armed
      var dropOpenRef = react.useRef(null);
      react.useEffect(function () { return function () { if (dropOpenRef.current) clearTimeout(dropOpenRef.current); }; }, []);
      react.useEffect(function () {
        if (!sheetOpen) { setSheetHandleGone(false); return; }
        var t = setTimeout(function () { setSheetHandleGone(true); }, DROP_OUT_MS);
        return function () { clearTimeout(t); };
      }, [sheetOpen]);
      react.useEffect(function () {
        if (!viewport) return;
        var tabs = typeof conversationTablist === "function" ? conversationTablist() : null;
        var next = null;
        if (tabs && typeof tabs.getBoundingClientRect === "function") {
          var r = tabs.getBoundingClientRect();
          if (r && r.height > 0 && r.bottom > 0) next = { top: r.top, bottom: r.bottom };
        }
        setSheetTop(next);
      }, [sheetOpen, viewport]);
      react.useEffect(function () {
        return function () {
          if (sheetTimerRef.current) clearTimeout(sheetTimerRef.current);
        };
      }, []);
      // The retract is driven by a CLASS on the DOM node rather than by state: a
      // state change re-renders the whole (possibly huge) list on the very frame the
      // animation starts, and that long task is what made the retract stutter. React
      // only rewrites `class` when the prop changes, so a class added here survives
      // re-renders until the curtain is actually gone.
      var closeSheet = function () {
        if (!sheetOpen || sheetTimerRef.current) return;
        noteClosed("sheet");   // where they were when they shut the curtain
        var el = sheetRef.current;
        if (el && el.classList) {
          el.classList.remove("dqt-sheet-open");
          el.classList.add("dqt-sheet-closing");
        }
        // the timer sits just past the exit animation (0.3s): there is no
        // animationend listener, so this is what actually closes the curtain
        sheetTimerRef.current = setTimeout(function () {
          sheetTimerRef.current = null;
          setSheetOpen(false);
          // the column only exists across the curtain: a later drop starts closed
          setMarksCol(false);
          // the panel was open before the curtain: slide it back in instead of
          // letting it pop into place (the reader saw that pop as a flash)
          if (open) setPanelAside("return");
        }, 340);
      };
      var openSheet = function () {
        if (sheetOpen || panelAside) return;
        armRestore("sheet");   // the position the reader closed the curtain at, if any
        if (sheetTimerRef.current) { clearTimeout(sheetTimerRef.current); sheetTimerRef.current = null; }
        // reopening mid-retract: the node still carries the exit class and React
        // would not put the enter class back on its own (that prop never changed)
        var restoreEnterClass = function () {
          var node = sheetRef.current;
          if (node && node.classList) {
            node.classList.remove("dqt-sheet-closing");
            node.classList.add("dqt-sheet-open");
          }
        };
        if (open) {
          // The docked panel goes home FIRST — its own collapse motion, start to
          // finish — and only then does the curtain drop. Two reasons, both seen in
          // the browser: (1) the enter animation used to be armed at CLICK time, so
          // by the time the curtain became visible most of its 0.46s drop was
          // already spent and it looked like it snapped into place; (2) the panel
          // was pulled into the sheet mid-slide, which read as it flashing away.
          setPanelAside("tuck");
          sheetTimerRef.current = setTimeout(function () {
            sheetTimerRef.current = null;
            restoreEnterClass(); // the drop animation starts HERE, with the first paint
            setSheetOpen(true);
            setPanelAside(null);
          }, PANEL_TUCK_MS);
        } else {
          restoreEnterClass();
          setSheetOpen(true);
        }
      };
      // The drop is armed by the class the open commit writes, so its clock starts inside
      // that commit. On a long outline the commit is a long task of its own (the whole list
      // re-laid out at the curtain's width), and an animation whose 0.46s runs while its own
      // first frame is still being laid out is over before anything is painted — the failure
      // 0.7.4 fixed for the host-driven load, and the same shape of failure when the cost is
      // ours. Re-arming it here, with the open state already in the DOM and before the
      // browser paints it, puts the layout and the animation on the same frame.
      react.useLayoutEffect(function () {
        if (!sheetOpen) return;
        var node = sheetRef.current;
        if (!node || !node.style) return;
        node.style.animation = "none";
        void node.offsetWidth;   // pay the commit's layout HERE, before the drop starts
        node.style.animation = "";
      }, [sheetOpen]);
      // "return" only needs to exist for one painted frame: the panel renders at
      // its collapsed spot, and releasing it lets the left/clip transition carry
      // it back open. The tuck must NOT be released here — it is held until the
      // curtain actually opens.
      react.useEffect(function () {
        if (panelAside !== "return") return;
        var raf = requestAnimationFrame(function () {
          raf = requestAnimationFrame(function () { setPanelAside(null); });
        });
        return function () { cancelAnimationFrame(raf); };
      }, [panelAside]);

      // ---- search: header button opens a keyword box; Enter cycles through
      // matching headings and jumps to each ----
      var _s13 = react.useState(false);
      var searchOpen = _s13[0];
      var setSearchOpen = _s13[1];
      var _s14 = react.useState("");
      var query = _s14[0];
      var setQuery = _s14[1];
      var _s15 = react.useState(0);
      var matchIdx = _s15[0];
      var setMatchIdx = _s15[1];
      var searchRef = react.useRef(null);
      // animation state: hidden | enter | shown | out; and a transient
      // "searching" flag that drives the spinner
      var _s16 = react.useState("hidden");
      var searchAnim = _s16[0];
      var setSearchAnim = _s16[1];
      var _s17 = react.useState(false);
      var searching = _s17[0];
      var setSearching = _s17[1];
      var searchTimerRef = react.useRef(null);
      // search scope: "title" (default) or "full" (user messages + AI replies)
      var _s18 = react.useState("title");
      var searchScope = _s18[0];
      var setSearchScope = _s18[1];
      // previous scope kept briefly so the old label cross-fades with the new one
      var _s19 = react.useState(null);
      var prevScope = _s19[0];
      var setPrevScope = _s19[1];
      var scopeTimerRef = react.useRef(null);
      // recent searches, most-recent-first (browser-local; committing a search
      // fills it, an empty box offers it back as one-tap chips)
      var _sHist = react.useState(searchHistLoad);
      var searchHist = _sHist[0];
      var setSearchHist = _sHist[1];
      var commitSearchHist = function (q, scope) {
        // functional update: two commits in one batch must not drop each other
        setSearchHist(function (prev) { return searchHistRemember(prev, q, scope); });
      };
      // search scope: "title" (default) / "prompts" (only your own questions; an
      // empty box shows the questions view) / "full" (user messages + AI replies
      // in this session) / "cross" (the HOST's full-text index across every
      // visible session). ONE pill cycles the four, so a new scope costs no extra
      // button.
      var promptsView = searchScope === "prompts";
      var scopeLabel = function (scope) {
        if (scope === "prompts") return T("search.scope.prompts");
        if (scope === "full") return T("search.scope.full");
        if (scope === "cross") return T("search.scope.cross");
        return T("search.scope.title");
      };
      // Entering or leaving the 提问 scope swaps the list between the outline and
      // the questions view — behind the same two-phase fade as of old: the list
      // fades out, the mode changes while it is invisible, then it fades back in,
      // so the two lists never blend into each other mid-swap.
      var swapQuestionsView = function (want) {
        if (listFadeTimers.current.out) clearTimeout(listFadeTimers.current.out);
        if (listFadeTimers.current.in) clearTimeout(listFadeTimers.current.in);
        listFadeTimers.current.out = null;
        listFadeTimers.current.in = null;
        if (want === questionsOnly && listFade === "idle") return;
        // reduce motion is a real preference: swap without the two-phase fade
        var calm = false;
        try {
          calm = typeof window !== "undefined" && typeof window.matchMedia === "function"
            && window.matchMedia("(prefers-reduced-motion: reduce)").matches === true;
        } catch (e) { calm = false; }
        if (calm) {
          setQuestionsOnly(want);
          setListFade("idle");
          return;
        }
        setListFade("out");
        listFadeTimers.current.out = setTimeout(function () {
          listFadeTimers.current.out = null;
          setQuestionsOnly(want);
          setListFade("in");
          listFadeTimers.current.in = setTimeout(function () {
            listFadeTimers.current.in = null;
            setListFade("idle");
          }, 260);
        }, 150);
      };
      var toggleScope = function () {
        var next = searchScope === "title" ? "prompts"
          : (searchScope === "prompts" ? "full" : (searchScope === "full" ? "cross" : "title"));
        setPrevScope(searchScope);
        setSearchScope(next);
        setMatchIdx(0);
        if (scopeTimerRef.current) clearTimeout(scopeTimerRef.current);
        scopeTimerRef.current = setTimeout(function () { setPrevScope(null); }, 300);
        swapQuestionsView(next === "prompts");
      };
      // ---- fuzzy matching: an independent switch beside the scope pill --------
      // Off (default) = the folded CONTIGUOUS match. On = subsequence matching, so
      // keywords tolerate text wedged in between ("模糊匹配" also finds "模糊的匹配").
      var _sFz = react.useState(function () { return prefsStore.get().fuzzy; });
      var fuzzy = _sFz[0];
      var setFuzzy = _sFz[1];
      var toggleFuzzy = function () {
        setFuzzy(!fuzzy);
        setMatchIdx(0);
      };

      // ---- cross-session search (the host's own full-text index) --------------
      // "cross" scope asks the HOST to search message text across every visible
      // session. Two host facts shape the code below: one search returns at most
      // `searchResultLimit` (20) items plus a `hasMore` flag, and an item carries
      // only `{sessionId, snippet}` — NO seq. So a hit cannot be jumped to directly:
      // clicking one switches to that session and re-runs the same keyword here (the
      // pendingLocate hand-off below).
      var _sCross = react.useState({ phase: "idle", rows: [], more: false, error: "" });
      var cross = _sCross[0];
      var setCross = _sCross[1];
      var crossAbortRef = react.useRef(null);
      var crossTimerRef = react.useRef(null);
      var crossTitle = function (id) {
        var sessions = hostSessions();
        try {
          var snap = sessions && sessions.list && typeof sessions.list.getSnapshot === "function"
            ? sessions.list.getSnapshot() : null;
          var rec = snap && snap.byId ? snap.byId[id] : null;
          if (rec && typeof rec.displayTitle === "string" && rec.displayTitle !== "") return rec.displayTitle;
        } catch (e) { /* title is decoration: the id is the fallback */ }
        return id;
      };
      // Which hits may be OFFERED. The host index covers every persisted session on
      // disk — including archived ones and sessions of workspaces this profile no
      // longer lists — so an unfiltered list offers rows that cannot be opened. The
      // rule below is the sidebar's own content-search rule (ui-workspace
      // `sessionVisible` + the registry archive set): listed, not a subagent child,
      // not archived, and never a blank session unless it is the current one.
      var crossHitAllowed = function (id) {
        if (typeof id !== "string" || id === "") return false;
        var sessions = hostSessions();
        var snap = null;
        try {
          snap = sessions && sessions.list && typeof sessions.list.getSnapshot === "function"
            ? sessions.list.getSnapshot() : null;
        } catch (e) { snap = null; }
        var rec = snap && snap.byId ? snap.byId[id] : null;
        if (rec === undefined || rec === null) return false; // not listed: cannot be opened
        if (rec.origin === "subagent") return false;
        if (snap.current === id) return true;                // the open session always works
        if (rec.blank === true) return false;                // nothing in it to have matched
        var archived = null;
        try {
          var ws = tocHost && typeof tocHost.workspaces === "function" ? tocHost.workspaces() : null;
          var wsnap = ws && ws.list && typeof ws.list.getSnapshot === "function" ? ws.list.getSnapshot() : null;
          archived = wsnap && Array.isArray(wsnap.archivedSessionIds) ? wsnap.archivedSessionIds : null;
        } catch (e) { archived = null; }
        // No workspace registry (older host): fall back to the session list's word,
        // which is still far better than offering every indexed session on disk.
        if (archived && archived.indexOf(id) >= 0) return false;
        return true;
      };

      // ---- preference plumbing -------------------------------------------------
      // The store is the shared source (the native Settings section writes into it);
      // the states above are the panel's LIVE copy, so a drag or a toggle never waits
      // for a round-trip. `lastSeen` records every value the panel has already agreed
      // on, which is what separates "someone else changed this" (adopt it) from "the
      // panel itself just changed it" (leave the live value alone — otherwise a stale
      // store value would snap a half-finished drag back).
      //
      // Both effects MUST agree on the exact shape they compare, so every entry is kept
      // in the panel's own form rather than the stored one: `levels` as the joined key
      // (never the raw array) and `w` as the EFFECTIVE pixel width (a stored 0 only
      // means "the panel default"). Recording the raw stored value instead makes the
      // two comparisons disagree forever — the panel then republishes its default on
      // every pass and stomps a fresh change with the value it had just read back.
      var prefs = usePrefs();
      // ---- which surfaces exist ------------------------------------------------
      // 'both' is the historical behaviour. The other two do not merely prefer one
      // surface: they REMOVE the other, which is what was asked for (readers who only
      // ever use the curtain kept getting the docked panel's edge pill over the
      // transcript, and readers who only use the panel never wanted the droplet).
      var surface = prefs.surface === "curtain" ? "curtain" : (prefs.surface === "panel" ? "panel" : "both");
      var panelMode = surface !== "curtain";
      var curtainMode = surface !== "panel";
      // A preference change (or a document written elsewhere) must not leave the
      // removed surface on screen: close what is no longer offered.
      react.useEffect(function () {
        if (!curtainMode && sheetOpen) closeSheet();
        if (!panelMode && open) setOpen(false);
      }, [surface, sheetOpen, open]);
      // ---- the day strip (see its call site) -----------------------------------
      // Declared up here with the other hooks: an early "nothing to show yet"
      // return must not skip them, or the first empty render and every real one
      // disagree on the hook count (React #310). It reads the list's scroll
      // position directly — the labels are plain DOM and offsetTop is all the
      // answer needs — so the handler only ever sets one string.
      var _sDayStrip = react.useState("");
      var dayStripText = _sDayStrip[0];
      var setDayStripText = _sDayStrip[1];
      react.useEffect(function () {
        var el = listRef.current;
        if (!el || typeof el.addEventListener !== "function") return undefined;
        var sync = function () {
          var top = el.scrollTop || 0;
          if (top < 2) { setDayStripText(""); return; }
          var labels = typeof el.querySelectorAll === "function"
            ? el.querySelectorAll("[data-dqt-grouplabel]") : [];
          var cur = null;
          for (var i = 0; i < labels.length; i++) {
            if ((labels[i].offsetTop || 0) - 6 <= top) cur = labels[i];
            else break;
          }
          setDayStripText(cur ? String(cur.getAttribute("data-dqt-day") || "") : "");
        };
        el.addEventListener("scroll", sync);
        sync();
        return function () { el.removeEventListener("scroll", sync); };
      }, []);
      // ---- the curtain's own height (dragged from its bottom edge) -------------
      // The panel's blur twin needs the panel's REAL height: the panel's own height
      // is often auto (a stored 0), and a twin with no height blurs nothing — that
      // is what made the first twin invisible.
      //
      // Measured through a ResizeObserver, NOT on every render: reading offsetHeight
      // in a layout effect forces a synchronous layout of the whole (often huge)
      // outline on every single render, which is exactly the kind of thing that
      // turns a scroll or a jump into visible jank.
      var _sBlurH = react.useState(0);
      var panelBlurH = _sBlurH[0];
      var setPanelBlurH = _sBlurH[1];
      react.useEffect(function () {
        var el = panelRootRef.current;
        if (!el) return undefined;
        var measure = function () {
          var h = el.offsetHeight ? Math.round(el.offsetHeight) : 0;
          setPanelBlurH(function (prev) { return prev === h ? prev : h; });
        };
        if (typeof ResizeObserver === "function") {
          var ro = new ResizeObserver(measure);
          ro.observe(el);
          measure();
          return function () { ro.disconnect(); };
        }
        measure();
        return undefined;
      }, [open, sheetOpen]);
      // A revision, not a value: the probe's verdict must re-render the panel, while
      // the palette itself reads the module flag (so the card can clear it and the
      // next render — any preference write — picks the material back up).
      var _sGlassRev = react.useState(0);
      var bumpGlassRev = _sGlassRev[1];
      var _sSheetFrac = react.useState(null);
      var sheetDragFrac = _sSheetFrac[0];
      var setSheetDragFrac = _sSheetFrac[1];
      var sheetDragRef = react.useRef(null);
      var sheetResizeStart = function (e) {
        if (!e || e.button === 2) return;
        var h = (sheetRef.current && sheetRef.current.clientHeight) || window.innerHeight || 600;
        sheetDragRef.current = { y: e.clientY, frac: prefs.sheetHeight, h: h };
        setSheetDragFrac(prefs.sheetHeight);
        try { if (e.currentTarget && e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
      };
      var sheetResizeMove = function (e) {
        var d = sheetDragRef.current;
        if (!d) return;
        // dragging DOWN grows the curtain: the free edge is its bottom
        setSheetDragFrac(clampFrac(d.frac + (e.clientY - d.y) / d.h, 1));
      };
      var sheetResizeEnd = function () {
        if (!sheetDragRef.current) return;
        sheetDragRef.current = null;
        if (sheetDragFrac !== null) prefsStore.set({ sheetHeight: sheetDragFrac });
        setSheetDragFrac(null);
      };
      // ---- slow-device probe (see AUTO_OFF_KEY) --------------------------------
      // Sampled once per curtain opening, and only while the material is on. The
      // entrance is deliberately EXCLUDED: the 0.5s drop composites a blurred sheet
      // every frame by design, and sampling it is what switched the blur off in a
      // sandbox profile whose page then held the frame rate perfectly well. The
      // settled surface is what the reader actually lives with, so that is what gets
      // judged: 40 frames starting after the drop has landed.
      react.useEffect(function () {
        if (!sheetOpen || !prefs.glass || autoGlassOff) return undefined;
        if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") return undefined;
        var frames = [];
        var last = 0;
        var stop = false;
        var tick = function (t) {
          if (stop) return;
          if (last) frames.push(t - last);
          last = t;
          if (frames.length < 40) window.requestAnimationFrame(tick);
          else finish();
        };
        var finish = function () {
          stop = true;
          if (!frames.length) return;
          var sorted = frames.slice().sort(function (a, b) { return a - b; });
          var p90 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
          if (p90 > 26) {
            autoGlassOff = true;
            try { localStorage.setItem(AUTO_OFF_KEY, "1"); } catch (e) {}
            bumpGlassRev(function (n) { return n + 1; });
          }
        };
        // 620ms = the 500ms entrance plus a margin for its own landing frame
        var start = setTimeout(function () {
          if (stop) return;
          last = 0;
          window.requestAnimationFrame(tick);
        }, 620);
        var guard = setTimeout(finish, 620 + 1200);
        return function () { stop = true; clearTimeout(start); clearTimeout(guard); };
      }, [sheetOpen, prefs.glass]);
      // The render's own palette: blue shares the module object itself (default
      // path: zero behaviour change), any other theme merges the same keys.
      // Every C.* use below this line — rows, chips, the accent bar, hit marks —
      // follows the preference without touching a single call site.
      var C = glassC(themeC(prefs.accent), {
        glass: prefs.glass && !autoGlassOff,
        glassStrength: prefs.glassStrength
      });
      // the once-injected stylesheet cannot see per-render values: repaint its
      // three theme-dependent rules whenever the theme colour changes
      react.useEffect(function () { applyAccentCss(prefs.accent); }, [prefs.accent]);
      // The chat's own turn lane stays hidden exactly while this plugin's docked
      // panel exists ("curtain only" removes it, so the official lane comes back).
      // The cleanup matters: unloading the plugin must not leave the chat without
      // its navigation.
      react.useEffect(function () {
        applyNavCss(prefs.surface !== "curtain");
        return function () { applyNavCss(false); };
      }, [prefs.surface]);
      // Resolve the language for this render FIRST: the group builder below bakes the
      // localised turn stamps (昨天 versus a numeric date) into its memo, and `langKey`
      // is what tells that memo a language switch has to rebuild it.
      var langKey = setLanguage(prefs.lang, hostLanguage());
      // What the panel last handed to the store. A store value that comes back equal to
      // this is our own echo, not news — and the panel may already have moved on: it
      // restores all six levels the moment the last one is switched off, long before
      // that restore is written out, and the echo of the previous write would otherwise
      // undo it. So only a value that differs from BOTH the live state and this record is
      // an external change worth adopting. Size and position are not adopted at all:
      // this panel is their only writer, so a pull can never bring news, only a stale
      // copy — which is exactly what made a drag spring back to its previous size.
      var sent = react.useRef({
        dock: prefs.dock, y: prefs.y, w: prefs.w || PANEL_WIDTH, h: prefs.h,
        levels: prefs.levels.join(","), fuzzy: prefs.fuzzy
      });
      react.useEffect(function () {
        var localLevels = levels.join(",");
        var storeLevels = prefs.levels.join(",");
        if (prefs.dock !== dock && prefs.dock !== sent.current.dock) setDock(prefs.dock);
        if (storeLevels !== localLevels && storeLevels !== sent.current.levels) setLevels(prefs.levels.slice());
        if (prefs.fuzzy !== fuzzy && prefs.fuzzy !== sent.current.fuzzy) setFuzzy(prefs.fuzzy);
      }, [prefs]);
      // ...and publish the panel's own changes back, debounced: a drag fires on every
      // pointer move and the Settings section does not need that resolution.
      //
      // The record of what has been published advances only when the write actually
      // happens. This effect re-runs on EVERY change and its cleanup cancels the
      // pending timer, so a second adjustment inside the 400ms window replaces the
      // first one's patch; an eagerly advanced record would leave the cancelled field
      // looking published, the next pass would find nothing to publish, and the value
      // just dragged would never reach storage (measured in Edge: drag the width
      // 200 -> 150, drag the height 250ms later — the stored width stayed 200 and the
      // next load brought the panel back 50px wider than it was left).
      react.useEffect(function () {
        var seen = sent.current;
        var nextLevels = levels.join(",");
        var patch = {};
        if (dock !== seen.dock) patch.dock = dock;
        if (panelY !== seen.y) patch.y = panelY;
        if (panelW !== seen.w) patch.w = panelW;
        if (panelH !== seen.h) patch.h = panelH;
        if (nextLevels !== seen.levels) patch.levels = levels.slice();
        if (fuzzy !== seen.fuzzy) patch.fuzzy = fuzzy;
        if (!Object.keys(patch).length) return;
        // agree on the panel's form of each published value (see the note above), so the
        // next pass — including the one the store's own notification triggers — finds
        // nothing left to publish and the debounced write cannot bounce back
        var has = function (key) { return Object.prototype.hasOwnProperty.call(patch, key); };
        var timer = setTimeout(function () {
          if (has("dock")) seen.dock = patch.dock;
          if (has("y")) seen.y = patch.y;
          if (has("w")) seen.w = patch.w;
          if (has("h")) seen.h = patch.h;
          if (has("levels")) seen.levels = nextLevels;
          if (has("fuzzy")) seen.fuzzy = patch.fuzzy;
          prefsStore.set(patch);
        }, 400);
        return function () { clearTimeout(timer); };
      }, [dock, panelY, panelW, panelH, levels, fuzzy]);

      // ---- the curtain's bookmarks column --------------------------------------
      // ONE drawer, two tenants. The search column is measured and slid from the
      // right edge (see the flip effect above); the bookmarks ride the very same box,
      // motion and width, so the curtain needs no second mechanism. Opening either
      // tenant takes the other's place, and the docked panel keeps its star button
      // and full-view overlay — there the outline has no column to share.
      var _sMarksCol = react.useState(false);
      var marksCol = _sMarksCol[0];
      var setMarksCol = _sMarksCol[1];
      var toggleMarksCol = function () {
        if (marksCol) { setMarksCol(false); return; }
        setMarksCol(true);
        if (searchOpen) closeSearch();
      };
      var openSearch = function () {
        setSearchOpen(true);
        setSearchAnim("enter");
        if (marksCol) setMarksCol(false);
      };
      var closeSearch = function () {
        setSearchAnim("out");
        setQuery("");
        clearHighlights();
        setTimeout(function () {
          setSearchOpen(false);
          setSearchAnim("hidden");
        }, 240);
      };
      react.useEffect(function () {
        if (searchAnim === "enter") {
          var raf = requestAnimationFrame(function () { setSearchAnim("shown"); });
          return function () { cancelAnimationFrame(raf); };
        }
        return undefined;
      }, [searchAnim]);
      react.useEffect(function () {
        if (!searchOpen || !searchRef.current) return;
        // preventScroll: across the curtain the input arrives inside a column that is
        // still animating open, and focusing it must not scroll anything
        try { searchRef.current.focus({ preventScroll: true }); }
        catch (e) { searchRef.current.focus(); }
      }, [searchOpen]);
      // ---- the curtain's search column: its own box, and the motion that moves it --------
      // `sheetColW` is how much of the curtain's row the search column claims, and it is
      // computed HERE (not where the column is built) so the flip effect below keeps a stable
      // hook list on an empty conversation too — the panel bails out further down, and a hook
      // added after that point would change the hook count between renders (React #310).
      var searchColRef = react.useRef(null);
      var searchGeomRef = react.useRef(null);
      var sheetColW = (searchOpen || marksCol || searchAnim === "out") ? SHEET_SEARCH_W : 0;
      // The column used to animate its own WIDTH, and because the outline is the flex sibling
      // that grows into the rest of the row, every frame of that re-laid out every rendered row
      // (measured on a 34-row list: a width step per frame, ~18ms frames and a 76ms first hitch;
      // the cost grows with the list, which is what made opening search on a long session feel
      // stuck). The layout now flips in ONE commit — that single reflow is unavoidable, the text
      // has to re-wrap — and the movement rides on transforms, which the compositor owns:
      //   * opening: the column starts parked off the right edge and slides home, while the list
      //     is flipped back to where it sat before the flip and released, so the outline still
      //     travels left into place instead of jumping there;
      //   * closing: the column keeps its box for the exit and slides off first (the box only
      //     collapses when the exit state ends), then the list is flipped back to full width the
      //     same way.
      // Both elements are measured, never derived: the flip is the previous box minus the new one.
      react.useLayoutEffect(function () {
        var list = listRef.current;
        var col = searchColRef.current;
        if (!sheetOpen || !list || !col) { searchGeomRef.current = null; return undefined; }
        // `offsetLeft` is the box's own position: layout, never a transform. A rect here would
        // read back the very transform this effect applies, and the next commit would "flip"
        // from the parked position it just created (measured: the list swung 110px past its
        // resting spot and eased back).
        var layoutLeft = list.offsetLeft;
        var colLayout = sheetColW > 0;                       // the layout currently on screen
        var wantOpen = (!!searchOpen && searchAnim !== "out") || !!marksCol; // "out" is the exit in flight
        var colWidth = col.getBoundingClientRect().width;
        var prev = searchGeomRef.current;
        if (prev && prev.colLayout !== colLayout) {
          // the layout flipped under the reader: put the list back where it was, then release it
          var dx = prev.layoutLeft - layoutLeft;
          if (dx !== 0) {
            list.style.transition = "none";
            list.style.transform = "translateX(" + dx + "px)";
            requestAnimationFrame(function () {
              list.style.transition = "transform 0.24s " + EASE;
              list.style.transform = "";
              setTimeout(function () { list.style.transition = ""; }, 320);
            });
          }
        }
        if (prev && prev.wantOpen !== wantOpen) {
          if (wantOpen) {
            // parked just off the row's right edge, then slid home by the transition
            col.style.transition = "none";
            col.style.transform = "translateX(" + (colWidth || SHEET_SEARCH_W) + "px)";
            requestAnimationFrame(function () {
              col.style.transition = "transform 0.24s " + EASE;
              col.style.transform = "";
            });
          } else {
            // out it goes while its box is still there; the box collapses when the exit ends
            col.style.transition = "transform 0.24s " + EASE;
            col.style.transform = "translateX(" + (colWidth || SHEET_SEARCH_W) + "px)";
          }
        }
        if (colWidth === 0) {
          col.style.transition = "none";
          col.style.transform = "";
        }
        searchGeomRef.current = { colLayout: colLayout, layoutLeft: layoutLeft, wantOpen: wantOpen };
        return undefined;
      }, [sheetOpen, sheetColW, searchOpen, searchAnim, marksCol]);
      var onQueryChange = function (v) {
        setQuery(v);
        setMatchIdx(0);
        setSearching(true);
        clearHighlights();
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(function () { setSearching(false); }, 220);
      };

      // the group currently being read (under the list viewport middle):
      // it stays at full opacity, every other group is dimmed
      var _s10 = react.useState([]);
      var activeGroup = _s10[0];
      var setActiveGroup = _s10[1];
      var activeSigRef = react.useRef("");

      // ---- history paging: what is loaded, what is not, and how to ask ------------
      // The loader does NOT touch the transcript. It used to nudge it 26px off DSH's
      // stick-to-bottom line before every pull, to stop DSH's `toBottom` re-pin from
      // undoing an outline-triggered page-in (0.5.1). That nudge is visible in the middle
      // column, and it fires from the background loader too, so the reader saw the
      // conversation move while they were only reading the outline ("I did not click
      // anything, why did the middle panel scroll up"). It is also no longer needed: the
      // outline's follow has its own quiet window after any outline gesture
      // (`outlineTouchRef`), so a re-pin cannot drag the rail to the newest turn any more,
      // and `glideTo` keeps its own guard for the jumps the reader actually asks for.
      // The session face carries the host's own bookkeeping — `openState`, `hasMore`
      // and `loadingOlder` — so the panel never has to infer "is there more?" from a
      // button it found in the DOM. That inference is exactly what used to stall the
      // outline: the host renders its "load earlier" button only while `hasMore` and
      // DISABLES it while a page is in flight, so a scroll-up arriving during a load was
      // read as "nothing older" — the reader was told they had reached the beginning
      // with hundreds of turns still above them.
      var sessionFace = function () {
        var sessions = hostSessions();
        var binding = sessions && typeof sessions.binding === "function" ? sessions.binding(sessionId) : null;
        return binding && binding.session ? binding.session : null;
      };
      var faceSettled = function (face) { return face.openState === undefined || face.openState === "open"; };
      var historyBusy = function (face) { return !!face && face.loadingOlder === true; };
      // The beginning is reached only when the window says so AND nothing is in flight:
      // `hasMore` is stale while a page is being pulled (it flips once that page lands),
      // and reading it during a pull is exactly how "still loading" became "no more
      // history" for the reader.
      var historyExhausted = function (face) {
        return !!face && face.hasMore === false && !historyBusy(face) && faceSettled(face);
      };
      // The host's own "load earlier" control. The API above is the normal path, but a
      // build can expose the session face and still ignore the pull; clicking this is
      // exactly what the reader would do by hand, so the auto-loader falls back to it.
      // (The reader asked for precisely this: "when it loads, click that for me".)
      var viaHostButtonRef = react.useRef(function () { return false; });
      viaHostButtonRef.current = function () {
        var btn = findLoadOlderButton();
        if (!btn || btn.disabled) return false;
          btn.click();
        return true;
      };
      var viaHostButton = function () { return viaHostButtonRef.current(); };
      // Extend the window backwards by one host page (~50 messages): cheap and bounded,
      // the way to walk into older history rather than swallow it.
      // `interactive` = the reader asked for this (their own gesture in the outline). Only
      // then do we nudge the TRANSCRIPT off DSH's stick-to-bottom line — that nudge is what
      // used to make the conversation move while the reader was only reading the outline
      // ("I did not click anything and the middle panel scrolled up"). A background prefetch
      // leaves the transcript alone: if the reader is at the newest message, DSH keeps them
      // there, and if they are mid-transcript the host compensates the prepend itself.
      var pullPage = function () {
        var face = sessionFace();
        if (!face || typeof face.loadOlder !== "function") return false;
        if (historyBusy(face) || historyExhausted(face)) return false;
          try {
          var p = face.loadOlder();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } catch (e) { return false; }
        return true;
      };

      // ---- holding the reader's place while the list reflows ----------------------
      // Any load changes the list's height ABOVE the reader: the index reveals older
      // groups at the top, and a group that loads swaps two lines of preview for a whole
      // subtree. The list is a top-anchored flow, so a box can only grow downward — which
      // is exactly why the reader was pushed: everything under the grown box moves down.
      // The cure is not to grow the box upward (document flow cannot do that) but to take
      // that push back out of `scrollTop` in the SAME frame, which is indistinguishable
      // from growing upward: nothing the reader is looking at moves, the new rows simply
      // appear above the viewport. The anchor is the first group box in view, and
      // `data-group-idx` survives a ghost turning real (the group list does not change
      // length when a turn loads).
      // Scanning for it starts at the last known boundary: a full scan per scroll event
      // reads every rect in the list, which is what made long outlines stutter.
      var anchorAt = function (el) {
        var boxes = el.querySelectorAll("[data-group-idx]");
        if (!boxes || boxes.length === 0) return null;
        var lr = el.getBoundingClientRect();
        var limit = lr.top + 1;
        var i0 = anchorHintRef.current;
        if (i0 > boxes.length - 1) i0 = boxes.length - 1;
        if (i0 < 0) i0 = 0;
        // Walk from where the boundary was last seen — scrolling is gradual, so this reads
        // one or two rects per call. `i` ends up on the row that straddles the top edge.
        var i = i0;
        var r = boxes[i].getBoundingClientRect();
        while (r.bottom <= limit && i + 1 < boxes.length) { i++; r = boxes[i].getBoundingClientRect(); }
        while (r.bottom > limit && i > 0) {
          var prev = boxes[i - 1].getBoundingClientRect();
          if (prev.bottom <= limit) break;
          i--; r = prev;
        }
        // Choose the anchor. The FIRST REAL row in view wins: the placeholders ("未加载"
        // rows) are exactly what loads and grows, so anchoring below them keeps every row
        // the reader can see exactly where it is while the unloaded block grows upward out
        // of the viewport — which is the behaviour the reader asked for ("grow upward"). An
        // anchor ON a placeholder would sit still while everything under it slid down, and
        // an anchor on a row that straddles the top edge measures no growth at all (its own
        // top does not move). Falls back to the first fully visible row, then to whatever is
        // visible at the top. Bounded by what is on screen, so a few rects at most.
        var pick = i, pickTop = r.top, seenReal = false, seenFull = false;
        for (var k = i; k < boxes.length && k < i + 80; k++) {
          var rk = (k === i) ? r : boxes[k].getBoundingClientRect();
          if (rk.top >= lr.bottom) break;                     // past the bottom edge
          var ghostAttr = boxes[k].getAttribute ? boxes[k].getAttribute("data-ghost-turn") : null;
          var isGhost = ghostAttr !== null && ghostAttr !== undefined;
          if (!isGhost && !seenReal) { pick = k; pickTop = rk.top; seenReal = true; break; }
          if (isGhost && rk.top >= limit && !seenFull) { pick = k; pickTop = rk.top; seenFull = true; }
        }
        anchorHintRef.current = pick;
        // RELATIVE to the list's own top edge — never a viewport-absolute value.
        // The panel and the curtain travel on `transform` (dock slides, the drop),
        // which moves every row and the list box by the same amount: a relative
        // offset cancels it out, while an absolute one reads the animation as
        // "content grew" and the compensation drags the list away from where the
        // follow just placed it.
        return { idx: boxes[pick].getAttribute("data-group-idx"), top: pickTop - lr.top };
      };
      // What the reader is looking at, and where it sits. Sampled by the scroll handler —
      // so a host-side change landing mid-scroll is still caught — and right before any
      // change we start ourselves.
      var sampleAnchor = function (el) {
        var a = el ? anchorAt(el) : null;
        anchorRef.current = a ? { idx: a.idx, top: a.top, scrollTop: el.scrollTop } : null;
        return anchorRef.current;
      };
      var restoreAnchor = function (el) {
        var a = anchorRef.current;
        if (!a || !el || !el.isConnected) return false;
        var node = el.querySelector('[data-group-idx="' + a.idx + '"]');
        if (!node) { sampleAnchor(el); return false; }
        // relative to the list box, the same frame the anchor was sampled in (see
        // anchorAt): viewport motion of the whole panel cancels out here
        var top = node.getBoundingClientRect().top - el.getBoundingClientRect().top;
        var moved = el.scrollTop - a.scrollTop;   // what the reader (or a jump) scrolled
        var zf = liveZoom();
        // Growth above the anchor moves it DOWN by exactly as much as the content grew; the
        // reader scrolling up moves it down by exactly as much as they scrolled. Both happen
        // at once when a page lands mid-gesture, so subtract the reader's part rather than
        // refusing to compensate — the old "scrollTop changed, so the reader moved, skip"
        // guard is exactly why a load landing during a scroll was still seen pushing the
        // list. (The list carries `overflow-anchor: none`, so the browser is not adjusting
        // `scrollTop` behind our back and this sum stays honest.) The measured growth is in
        // visual pixels while `moved` is already in the scroller's own units, so the growth
        // term is divided by the live factor.
        var grew = (top - a.top) / zf + moved;
        if (Math.abs(grew) < 0.5 || Math.abs(grew) > (el.clientHeight || 0) * 3) {
          // nothing grew — or something absurd happened (a repaged list, a session swap):
          // re-baseline instead of chasing it
          a.scrollTop = el.scrollTop; a.top = top;
          return false;
        }
        var before = el.scrollTop;
        markProgramScroll();   // this write is ours, not the reader's
        el.scrollTop = before + grew;
        if (Math.abs(el.scrollTop - before) < 0.5) {
          // clamped (the reader is already at one end): nothing to hold on to
          sampleAnchor(el);
          return false;
        }
        a.scrollTop = el.scrollTop;
        a.top = top - grew * zf;    // the visual offset the anchor keeps from now on
        return true;
      };
      var holdPlace = function (el) { sampleAnchor(el); };
      // A host page lands over several ticks (window → snapshot → React render), so the
      // layout effect above is re-checked for a few frames — bounded, and it stops as soon
      // as the height settles, so an idle list costs nothing. Only ONE such loop may run:
      // a second one would correct the same content twice.
      var confirmPlace = function (el) {
        if (keepPlaceRafRef.current) cancelAnimationFrame(keepPlaceRafRef.current);
        var n = 0, lastH = -1;
        var step = function () {
          if (!el.isConnected || n > 8) { keepPlaceRafRef.current = null; return; }
          n++;
          restoreAnchor(el);
          var h = el.scrollHeight;
          if (h === lastH) { keepPlaceRafRef.current = null; return; }
          lastH = h;
          keepPlaceRafRef.current = requestAnimationFrame(step);
        };
        keepPlaceRafRef.current = requestAnimationFrame(step);
      };
      // ---- auto-load: follow the reader into the part that is not loaded ----------
      // The reader asked for this by name: "when I scroll into a gap, load it" — and,
      // just as firmly, "nothing at all when I turn it off". So the trigger is geometric
      // (an unloaded group that is actually in view) and the switch is consulted first.
      var AUTO_PACE_MS = 130;        // beat while merely PREFETCHING (nothing to catch up to)
      var AUTO_WAIT_MS = 40;         // beat while a page is in flight: the host is the limit
      var AUTO_BURST_MAX = 60;       // runaway guard only: a long gap must stay walkable
      var AUTO_BURST_IDLE_MS = 3000; // quiet this long and the budget is fresh again
      // Loading is something the READER asks for, so every automatic pull must be
      // answered by a real gesture (a wheel tick, a press, a key) within this window.
      // Purely geometric triggers — a freshly laid out list whose few rows all fit the
      // box, a panel/curtain opened, a window resized — look exactly like "an unloaded
      // turn is in view" without anyone having asked: opening the curtain once made this
      // loader call `loadThrough` on the first ghost it found, which materialised the
      // rest of the session (46k nodes, 300–900ms long tasks) before the curtain's own
      // 0.46s drop animation could paint. A gesture-gated loader cannot do that.
      var AUTO_GESTURE_MS = 1500;
      var ghostInView = function (el) {
        var ghosts = el.querySelectorAll("[data-ghost-turn]");
        if (ghosts.length === 0) return null;
        var box = el.getBoundingClientRect();
        for (var i = 0; i < ghosts.length; i++) {
          var r = ghosts[i].getBoundingClientRect();
          if (r.bottom > box.top && r.top < box.bottom) return Number(ghosts[i].getAttribute("data-ghost-turn"));
        }
        return null;
      };

      // How far AHEAD of the reader the gap is filled: while the bottom edge of the
      // nearest unloaded turn is still within this many viewports above the viewport's top
      // edge, the next page is fetched — so by the time the reader scrolls to where the
      // unloaded turns are, they are already real. The growth then happens ABOVE the view,
      // where nothing they are looking at can move; that is the trick that removes the seam
      // without animating anything.
      //
      // Measuring the GHOST (not the loaded/unloaded frontier) is what gives this its
      // hysteresis: the frontier group sits at the viewport's top edge by definition, so
      // "the frontier is within a viewport" was true no matter how much had just loaded,
      // and the loader pulled another page every beat until the whole log was in memory —
      // continuous host work, which is the stutter the reader hit while sitting still. A
      // ghost's distance, by contrast, grows by exactly the height of each page that lands,
      // so the chain stops once a page has put a viewport of real content above the reader.
      var PREFETCH_AHEAD = 1.2;
      var firstRealIndex = function () {
        var list = groupsRef.current || [];
        for (var i = 0; i < list.length; i++) if (!list[i].ghost) return i;
        return -1;
      };
      // The seq the host needs to page a turn in. The outline carries it for every turn
      // (loaded or not), because the host's projection and the jump loader both speak seq.
      var seqOfTurn = function (turn) {
        var list = groupsRef.current || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].turn === turn) return typeof list[i].seq === "number" ? list[i].seq : null;
        }
        return null;
      };
      // Jump the window straight to a turn the reader has ARRIVED at. `loadThrough(seq)` lets
      // the host page its own history (200 messages a hop) until the window covers that seq,
      // so a deep gap closes in ONE call — the reader's complaint was exactly this ("I have
      // already scrolled into the unloaded part and it is still loading slowly"). Paging
      // 50 messages at a time stays the fallback, and stays the rule while merely
      // prefetching ahead of them, where there is nothing to catch up to.
      //
      // The target is a MARGIN further back than the row in view: jumping to exactly that one
      // turn left the next "未加载" row sitting immediately above it, so the reader saw the gap
      // again as soon as they kept scrolling. Covering `AUTO_JUMP_MARGIN` rows at a time makes
      // one jump serve the next stretch of scrolling too.
      var AUTO_JUMP_MARGIN = 8;
      var jumpSeqFor = function (turn) {
        var list = groupsRef.current || [];
        var at = -1;
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].turn === turn) { at = i; break; }
        if (at < 0) return seqOfTurn(turn);
        for (var k = Math.max(0, at - AUTO_JUMP_MARGIN); k <= at; k++) {
          if (list[k] && typeof list[k].seq === "number") return list[k].seq;
        }
        return seqOfTurn(turn);
      };
      var loadThroughTurn = function (turn) {
        var face = sessionFace();
        if (!face || typeof face.loadThrough !== "function") return false;
        var seq = jumpSeqFor(turn);
        if (seq === null) return false;
        if (historyBusy(face) || historyExhausted(face)) return false;
          try {
          var p = face.loadThrough(seq);
          if (p && typeof p.catch === "function") p.catch(function () {});
        } catch (e) { return false; }
        return true;
      };
      var frontierApproaching = function (el) {
        // Read the UNLOADED rows by their own attribute. (They also carry
        // `data-group-idx`, but asking for the placeholder directly says what this is
        // about — and it is fewer boxes to measure.)
        var ghosts = el.querySelectorAll ? el.querySelectorAll("[data-ghost-turn]") : [];
        var box = el.getBoundingClientRect();
        var ahead = (box.height || 0) * PREFETCH_AHEAD;
        var above = null;   // distance from the nearest unloaded turn up to the viewport
        for (var i = 0; i < ghosts.length; i++) {
          var r = ghosts[i].getBoundingClientRect();
          if (r.bottom > box.top) return true;      // unloaded content is in view
          above = box.top - r.bottom;               // the last ghost is the nearest one
        }
        return above !== null && above < ahead;
      };
      var autoRetry = function (fast) {
        if (autoTimerRef.current) return;
        autoTimerRef.current = setTimeout(function () {
          autoTimerRef.current = null;
          pullBusyRef.current = false;
          var el = listRef.current;
          if (!el) return;
          // If our own pull changed nothing while the host still has older history, this
          // build is not honouring the API pull: fall back to the host's own control, once
          // per attempt. The reader asked for exactly this ("click that for me").
          var w = autoWatchRef.current;
          if (w) {
            var moved = firstRealIndex() !== w.frontier;
            if (moved) autoWatchRef.current = null;
            else {
              w.tries = (w.tries || 0) + 1;
              // three beats (≈0.4s) with nothing moving means this build is not landing our
              // pull: click the host's own control once instead of waiting forever
              if (!w.clicked && w.tries >= 3) {
                var face2 = sessionFace();
                if (!face2 || !historyBusy(face2)) w.clicked = viaHostButton() || true;
              }
            }
          }
          autoLoadStep(el);
        }, fast ? AUTO_WAIT_MS : AUTO_PACE_MS);
      };
      var autoLoadStep = function (el, force) {
        if ((!autoLoadRef.current && !force) || !el || !el.isConnected) return false;
        if (pullBusyRef.current) return true;   // a pull is in flight: still progressing
        var now = Date.now();
        if (now - autoStampRef.current > AUTO_BURST_IDLE_MS) autoBurstRef.current = 0;
        if (autoBurstRef.current >= AUTO_BURST_MAX) return false;
        var face = sessionFace();
        var ghostTurn = ghostInView(el);
        if (!face) {
          // no session service (older host): the host's own control is all there is
          if (el.scrollTop <= 24 && findLoadOlderButton() && viaHostButton()) {
            autoBurstRef.current++; autoStampRef.current = now; return true;
          }
          return false;
        }
        if (historyBusy(face)) {
          // a page is in flight: WAIT for it, on a SHORT beat, so the next one starts as soon
          // as the host is done with this one (the host, not our pacing, should be the limit).
          // Reading "in flight" as "no more history" is the bug that stopped the loading.
          // These waits are not pages, so they do not spend the page budget — but they are
          // capped, so a genuinely stuck pull cannot spin here.
          autoBusyRef.current++;
          if (autoBusyRef.current <= 60) autoRetry(true);
          return true;
        }
        if (historyExhausted(face)) return false;
        // Nothing the reader did — no wheel, no press, no key — since the window above:
        // a geometric coincidence (a fresh list that happens to fit, a newly opened
        // curtain, a resized window) is not a request to load history.
        if (Date.now() - autoGestureRef.current > AUTO_GESTURE_MS) return false;
        // A ghost the reader can actually see, or the gap coming up on them.
        if (ghostTurn !== null || frontierApproaching(el)) {
          // ARRIVED at an unloaded turn: cover it in one host call (`loadThrough`), which is
          // what the reader expects ("it should load the moment I scroll to it"). A deep gap
          // walked 50 messages at a time is what made it feel like it never caught up.
          // MERELY APPROACHING (the prefetch band): one page at a time, so history is fetched
          // just ahead of the reader and nothing large lands while they sit still.
          holdPlace(el);                       // remember the place BEFORE the height changes
          autoBurstRef.current++; autoStampRef.current = now;
          pullBusyRef.current = true;
          var started = ghostTurn !== null
            ? (loadThroughTurn(ghostTurn) || pullPage())
            : pullPage();
          if (!started) { pullBusyRef.current = false; return false; }
          autoBusyRef.current = 0;   // a load started: the wait cap is per stuck load
          // One watch across the whole fruitless streak, not one per pull: re-arming it
          // every beat would reset the count and the fallback would never fire.
          if (!autoWatchRef.current) autoWatchRef.current = { frontier: firstRealIndex(), tries: 0, clicked: false };
          confirmPlace(el);                    // a load lands over several ticks
          autoRetry(true);
          return true;
        }
        // Nothing unloaded is near, so there is nothing to fetch. There used to be an
        // unconditional "we are at the very top, pull anyway" branch here; it was both
        // redundant (at the true top the unloaded turns ARE on screen, so the branch above
        // fires) and harmful: it kept pulling while the reader sat still, page after page,
        // which is host work they never asked for.
        return false;
      };
      var loadOlderOutline = function (el) {
        var grow = function () {
          if (visibleCount >= groups.length) return false;
          // Reveal only rows that are already LOADED. A placeholder would render as
          // 未加载, and the reader's rule for this gesture is "one page, like the host's
          // own 加载更早" — the index must not run ahead of the history behind it.
          var top = groups.length - visibleCount;
          var run = 0;
          while (run < PAGE_SIZE && top - 1 - run >= 0 && groups[top - 1 - run] && !groups[top - 1 - run].ghost) run++;
          if (!run) return false;
          // Revealing older rows prepends them, so the reader's content is pushed down.
          // Sample first and let the layout effect take the push out again in the same
          // frame: correcting two frames later (the old double-rAF) IS the bounce the
          // reader saw when they reached the unloaded part of the list.
          holdPlace(el);
          setVisibleCount(Math.min(groups.length, visibleCount + run));
          // the revealed rows are not in the DOM yet, so re-check once after the render:
          // if the reveal uncovered unloaded turns, they load within the same gesture
          autoRetry();
          return true;
        };
        var viaHostButton = function () { return viaHostButtonRef.current(); };
        // In SEARCH mode the list shows matches, not the outline: paging the outline's
        // own window would change nothing the reader can see, whereas loading the
        // conversation's older messages extends what the search can cover at all (the
        // whole-log index only carries bounded previews). So the host pull comes first
        // while a query is active.
        if (query.trim() !== "") {
          holdPlace(el);
          var pulled = pullPage() || viaHostButton();
          if (pulled) confirmPlace(el);
          return pulled || grow();
        }
        // Outline mode: reveal the next slice of the index and pull exactly ONE host
        // page — the same `loadOlder()` the host's own 加载更早 button calls. This used
        // to run the auto-loader here, whose "cover the ghost you reached" path pages up
        // to 200 messages a hop: one wheel arrival could therefore load several times
        // what the button loads and leave the outline full of 未加载 rows.
        var grew = grow();
        var fetched = pullPage() || viaHostButton();
        // Nothing loaded above the window (the frontier): wait for the page to land and
        // reveal its turns then. When the index COULD advance, the jump above already
        // moved the reader off the top, which re-arms the gesture by itself.
        if (fetched && !grew) pendingRevealRef.current = true;
        return grew || fetched;
      };

      // older history still reachable? the outline can always page its own window
      // further, and beyond that the session face decides (see historyExhausted)
      var canLoadOlder = function () {
        var face = sessionFace();
        if (visibleCount < groups.length) return true;
        if (face) return !historyExhausted(face);
        return !!findLoadOlderButton();
      };
      // Positive evidence that the beginning really is reached — the ONLY state that may
      // claim it in the hint. A pull in flight, a spent burst budget or a switched-off
      // auto-loader are all "not now", never "nothing older".
      var atHistoryStart = function () {
        if (visibleCount < groups.length) return false;
        var face = sessionFace();
        if (face) return historyExhausted(face);
        return !findLoadOlderButton();
      };

      // wheel up (toward older) loads more when the list is at its top or has
      // nothing to scroll (content shorter than the panel) — so scrolling up
      // always refreshes older turns, even without a visible scrollbar
      var onListWheel = function (e) {
        outlineTouchRef.current = Date.now();
        autoGestureRef.current = Date.now();   // a wheel tick is a reader gesture
        var el = listRef.current;
        if (!el) return;
        hoverEnd(true);
        if (e.deltaY >= 0) {
          // still scrolling down at the very end of the outline: say so. Outline
          // mode only — the search list has its own persistent hint line.
          var max = el.scrollHeight - el.clientHeight;
          if (max > 4 && el.scrollTop >= max - 4 && query.trim() === "") showBanner(T("hint.bottom"));
          return;
        }
        if (hint === "more") setHint(""); // scrolling up is what the hint asked for
        if (el.scrollTop <= 1) {
          // ONE page per arrival, exactly like the host's own 加载更多: a spin used to
          // reveal another PAGE_SIZE of index rows on EVERY tick, so one gesture could
          // uncover far more turns than were loaded and leave 未加载 rows behind. The
          // flag is cleared when the list leaves the top (see onListScroll).
          var alreadyLoaded = topLoadRef.current;
          topLoadRef.current = true;
          var progressed = alreadyLoaded ? false : loadOlderOutline(el);
          if (!progressed) {
            if (query.trim() !== "") {
              if (hint !== "oldest") setHint("oldest");
            } else if (atHistoryStart()) {
              showBanner(T("search.hintOldest"));
            } else if (!prefs.autoLoad) {
              // the honest message when the reader switched auto-loading off: there IS
              // more history, it simply is not being fetched behind their back
              showBanner(T("hint.autoOff"));
            }
            // otherwise a page is in flight (or this gesture's budget is spent): the
            // silence is deliberate — "已经是最早" here is what used to lie
          }
        }
      };

      // scroll to the top edge also loads older groups (keeps the visual position)
      // ---- the scroll-position indicator ---------------------------------------
      // A density ruler plus a viewport marker on the list's right edge.
      //   * the TICKS are a TAPE: one slot per H1/H2, at least 7px apart, and when the
      //     slots overflow the window the tape slides with the scroll (see
      //     rulerLayout). Clicking one jumps to its heading.
      //   * the MARKER is where the reader is: a short vertical bar ("bar") or a soft
      //     band ("band"). Its height is the viewport's share of the content; the bars
      //     under it are the ones painted in the theme colour.
      // It must live OUTSIDE the scroller: the list carries a top/bottom fade mask,
      // and anything drawn inside it is eaten at the ends (the "clipped, odd" look).
      var barHostRef = react.useRef(null);
      var barThumbRef = react.useRef(null);
      var barTapeRef = react.useRef(null);
      var barDragRef = react.useRef(null);
      var _sBarHot = react.useState(false);
      var barHot = _sBarHot[0];
      var setBarHot = _sBarHot[1];
      // The bottom needs room for the panel's 12px corner AND the marker's 5px glow,
      // or the end of the mark gets shaved off exactly when it reaches the bottom.
      var BAR_BOTTOM_GAP = 20;
      var BAR_INSET_TOP = 10;
      var TICK_MIN_GAP = 7;        // the ruler stops getting denser than this
      var barMode = prefs.scrollbar === "band" ? "band" : "bar";
      // the marker lives in its own lane, never on top of the rows: the list keeps
      // this much padding on its right so text and the current-group box stop short
      // The curtain has room, so the whole ruler scales up with the marker: the lane
      // widens, the ticks get longer and the frame grows with them.
      var barScale = sheetOpen ? 1.6 : 1;
      var barTickW = Math.round(10 * barScale);
      var barLane = (barMode === "band" ? 22 : 24) + (sheetOpen ? 8 : 0);
      // The air between the list's content edge and the lane. The current-group box
      // bleeds 5px into it (its own -5px side margin), so the box the reader sees sits
      // ~13px from the band — two tinted frames needed room, they were nearly touching.
      var BAR_TEXT_GAP = 18;
      // where the marker currently sits, written straight to the DOM: a re-render per
      // scroll frame would rebuild the whole outline
      // One pass over the scroll position: the tape (the ruler) slides, and the marker
      // (a rounded bar, or the band that wraps the ruler) follows.
      var layoutScrollBar = function (el) {
        if (typeof layoutBarLane === "function") layoutBarLane();
        var host = barHostRef.current;
        var thumb = barThumbRef.current;
        var tape = barTapeRef.current;
        if (!host || !el) return;
        var view = el.clientHeight || 0;
        var total = el.scrollHeight || 0;
        var laneH = host.clientHeight || 0;
        var track = Math.max(40, laneH - BAR_INSET_TOP - BAR_BOTTOM_GAP);
        var share = total > 0 ? Math.min(1, view / total) : 1;
        var scrollTop = el.scrollTop || 0;
        var room = Math.max(1, total - view);
        var pos = Math.max(0, Math.min(1, scrollTop / room));
        var canScroll = total - view > 4;
        // The ruler: one slot per heading, at least TICK_MIN_GAP apart. When the slots
        // overflow the window the tape is taller and slides with the scroll — the bars
        // move as the outline moves, and a dense stretch stays dense.
        if (tape && tape.style) {
          var kids = tape.children || [];
          var laid = rulerLayout(kids.length, total, track, scrollTop, view, TICK_MIN_GAP);
          for (var ti = 0; ti < kids.length; ti++) {
            var kid = kids[ti];
            var g = laid.ticks[ti];
            if (!kid || !kid.style || !g) continue;
            kid.style.display = "";
            kid.style.top = g.top + "px";   // the slot; the 10px box centres its bar 5px in
            var bar = kid.firstElementChild || (kid.children && kid.children[0]);
            if (bar && bar.style) {
              bar.style.background = g.inView ? C.accent : "rgba(128,128,128,0.32)";
              bar.style.opacity = g.inView ? "0.95" : "0.8";
            }
          }
          tape.style.height = laid.tapeH + "px";
          tape.style.transform = "translateY(" + Math.round(-laid.offset) + "px)";
        }
        if (!thumb || track <= 8) return;
        // The mark is the viewport's share of the content: its height is that share and
        // its travel is the scroll's. (With share*track < the 28px grab floor the mark
        // keeps its grab size and the bottom end gives way.)
        var markHeight = Math.max(28, Math.round(track * share));
        var markTop = Math.max(0, Math.min(track - markHeight, Math.round((track - markHeight) * pos)));
        thumb.style.height = markHeight + "px";
        // the element's own top already carries BAR_INSET_TOP (see its style), so the
        // transform adds only the travel — one inset, or the mark sits 10px low
        thumb.style.transform = "translateY(" + markTop + "px)";
        thumb.style.opacity = canScroll ? "1" : "0.3";
        thumb.style.pointerEvents = canScroll ? "auto" : "none";
      };
      // The lane is an in-flow flex column beside the list, so there is nothing to
      // position by hand: this stays as a no-op because layoutScrollBar calls it.
      var layoutBarLane = function () {};
      var onBarDown = function (e) {
        var el = listRef.current;
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        // A drag is measured in CONTENT space, fixed at the moment it starts: the
        // pointer's travel maps to the content that existed then, so history arriving
        // underneath can never accelerate the reader towards the top.
        var host0 = barHostRef.current;
        var track0 = Math.max(1, (host0 ? host0.clientHeight : 0) - BAR_INSET_TOP - BAR_BOTTOM_GAP);
        var thumbH0 = barThumbRef.current ? barThumbRef.current.offsetHeight || 22 : 22;
        barDragRef.current = {
          moved: false,
          startY: e.clientY,
          startTop: el.scrollTop || 0,
          room0: Math.max(1, el.scrollHeight - el.clientHeight),
          travel0: Math.max(1, track0 - thumbH0)
        };
        setBarHot(true);
        if (e.currentTarget && e.pointerId !== undefined && e.currentTarget.setPointerCapture) {
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* no capture: fine */ }
        }
      };
      var onBarMove = function (e) {
        var d = barDragRef.current;
        var el = listRef.current;
        if (!d || !el) return;
        var dy = e.clientY - d.startY;
        if (Math.abs(dy) > 2) d.moved = true;
        // Reached the top: stand still until the page that arrival asked for lands.
        // The pointer turning back DOWN is an ordinary drag, though — keeping the hold
        // there latched the mark at the top until the button was released.
        if (d.hold) {
          if (e.clientY > d.holdY + 1) d.hold = false;
          else if (el.scrollHeight <= d.holdHeight) return;
          else d.hold = false;
        }
        var want = d.startTop + (dy / d.travel0) * d.room0;
        var room = Math.max(1, el.scrollHeight - el.clientHeight);
        var next = Math.max(0, Math.min(room, want));
        if (next <= 0 && dy < 0) {
          if (!d.hold) { d.hold = true; d.holdY = e.clientY; d.holdHeight = el.scrollHeight; }
        }
        el.scrollTop = Math.round(next);
      };
      var onBarUp = function (e) {
        var d = barDragRef.current;
        barDragRef.current = null;
        setBarHot(false);
        if (e && e.currentTarget && e.currentTarget.releasePointerCapture && e.pointerId !== undefined) {
          try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
        // a press that did not drag centres the view on the pointer instead
        if (d && !d.moved) {
          var el = listRef.current;
          var host = barHostRef.current;
          var thumb = barThumbRef.current;
          if (el && host && thumb) {
            var rect = host.getBoundingClientRect();
            // the same band the mark travels in (see layoutScrollBar): the lane's top
            // inset belongs to both ends, or a press lands the view a hair off
            var track = Math.max(1, (host.clientHeight || 0) - BAR_INSET_TOP - BAR_BOTTOM_GAP);
            var thumbH = thumb.offsetHeight || 22;
            var y = Math.max(0, Math.min(track - thumbH, e.clientY - rect.top - BAR_INSET_TOP - thumbH / 2));
            var room = Math.max(1, el.scrollHeight - el.clientHeight);
            el.scrollTop = Math.round((y / Math.max(1, track - thumbH)) * room);
          }
        }
      };
      var onListScroll = function (e) {
        // A scroll the panel caused itself (see markProgramScroll) carries no
        // reader intent: it still updates the bottom state and the paging anchor,
        // but it must not refresh the follow's quiet window or spend the
        // "back to where I left" memory.
        var programmatic = Date.now() < programScrollRef.current;
        if (!programmatic) outlineTouchRef.current = Date.now();
        // the scroll container itself: a real scroll event's `currentTarget` IS the list
        // element, which is also what the paging logic reads geometry from
        var el = e.currentTarget;
        syncAtBottom(el);
        var upward = el.scrollTop < lastScrollTopRef.current - 2;
        if (upward) {
          if (hint === "more") setHint("");
          if (hoverCard) hoverEnd(true);
        }
        var wasAbove24 = lastScrollTopRef.current > 24;
        lastScrollTopRef.current = el.scrollTop;
        // leaving the top re-arms the one-page gate (see onListWheel): a later
        // arrival is a new request, staying here is not
        if (el.scrollTop > 24) topLoadRef.current = false;
        layoutScrollBar(el);
        if (!programmatic) syncBackBtn(el);   // reached the remembered place by hand? the button is done
        // Remember what the reader is looking at. Sampling on every scroll event is what
        // lets a change the reader did NOT start — the host extending the window by itself
        // — be compensated too: the layout effect knows where the anchored row was before
        // the height changed and puts it back before the push is ever painted.
        sampleAnchor(el);
        // The gap is filled AHEAD of the reader, so "reached the very top" is not the only
        // trigger any more: on any upward movement, ask the auto-loader whether the
        // unloaded stretch is coming into range (it decides, see frontierApproaching).
        // Throttled, because that probe reads geometry.
        // no automatic paging any more: the reader asks by reaching the top
        if (el.scrollTop <= 24) {
          // Reaching the top is the ONLY place the exhausted case can be told
          // apart from "keep scrolling": after a search the list is parked at the
          // bottom, so the first wheel-up merely scrolls and never gets here.
          var atTopFresh = wasAbove24 && !barDragRef.current && (!programmatic || query.trim() !== "");
          // the outline window grows only on that fresh arrival too: sitting at the top used
          // to keep revealing ghost pages, which looked like a flood of 未加载 rows
          if (atTopFresh) topLoadRef.current = true;
          var progressed = atTopFresh ? loadOlderOutline(el) : false;
          if (!progressed && upward) {
            if (query.trim() !== "") {
              if (hint !== "oldest") setHint("oldest");
            } else if (atHistoryStart()) {
              showBanner(T("search.hintOldest"));
            }
          }
        }
      };

      // ---- panel scale (prefs.zoom) ------------------------------------------
      // The preference magnifies what is INSIDE the panel — text, icons, buttons and
      // their spacing — and never the panel's own box: the reader keeps full control
      // of the size by dragging. A CSS zoom on the panel would scale the box as well,
      // so every length that defines the box is divided by the factor and zoom
      // multiplies it straight back: the box stays exactly the size that was dragged
      // while the content inside is magnified (and simply shows less of itself).
      // Measured on this Chromium: zoom scales the element's own box, its insets, its
      // clip-path and viewport units, and getBoundingClientRect reports the scaled
      // (visual) values.
      var zoom = prefs.zoom > 0 ? prefs.zoom : 1;
      // a length that must keep its VISUAL value under zoom (zoom multiplies it back)
      var zLen = function (v) {
        if (zoom === 1) return typeof v === "number" ? v + "px" : v;
        return typeof v === "number" ? (v / zoom) + "px" : "calc(" + v + " / " + zoom + ")";
      };
      // The curtain carries its OWN scale: the docked panel's factor does not apply to it,
      // and a reader who wants a dense outline in the dock and a larger one across the
      // curtain (or the other way round) gets two independent sliders.
      //
      // The slider's 100% is 0.9 of the size the curtain had before this setting existed: the
      // reader asked for that base once they could compare it with a scaled one, and 100% is
      // still what the card reads at the default — the mapping is re-based here instead of
      // shipping a slider whose default reads 90%, so a stored factor keeps meaning the same
      // fraction of this base.
      var SHEET_ZOOM_BASE = 0.9;
      var sheetZoom = (prefs.sheetZoom > 0 ? prefs.sheetZoom : 1) * SHEET_ZOOM_BASE;
      // Whichever surface is on screen owns the coordinate space the list lives in: the
      // scroller's scrollTop is in the zoomed space while getBoundingClientRect reports
      // visual pixels, so a measured delta has to be divided by THAT factor before it is
      // written back as a scroll offset (and a CSS length written inside the surface is
      // divided so it keeps its visual size).
      var liveZoom = function () { return sheetOpen ? sheetZoom : zoom; };
      var liveLen = function (v) {
        var f = liveZoom();
        if (f === 1) return typeof v === "number" ? v + "px" : v;
        return typeof v === "number" ? (v / f) + "px" : "calc(" + v + " / " + f + ")";
      };

      // ---- resize drags (right edge = width, bottom edge = height) ----
      // No upper bound and only a keep-it-usable floor: the reader decides how small
      // the panel gets. The drags only move the live state; the preference effect
      // persists the settled value (debounced), so there is exactly one writer.
      // A panel whose height is still "auto" (never dragged) starts from its REAL
      // height: the old fixed 400px guess made the panel jump on the first pointer
      // move. getBoundingClientRect reports the visual (post-zoom) height, which is
      // the same unit panelH is stored in.
      var dragStartH = function () {
        if (panelH > 0) return panelH;
        var el = panelRootRef.current;
        if (el && el.getBoundingClientRect) {
          var h = el.getBoundingClientRect().height;
          if (h > 0) return h;
        }
        return 400; // nothing measurable yet: a sane starting point
      };
      var onResizeWDown = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        var startX = e.clientX;
        var startW = panelW;
        var move = function (ev) {
          setPanelW(Math.max(120, startW + (ev.clientX - startX)));
        };
        var up = function () {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      };
      var onResizeHDown = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        var startY = e.clientY;
        var startH = dragStartH();
        var move = function (ev) {
          setPanelH(Math.max(60, startH + (ev.clientY - startY)));
        };
        var up = function () {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      };
      var onResizeCornerDown = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        var startX = e.clientX;
        var startY = e.clientY;
        var startW = panelW;
        var startH = dragStartH();
        var move = function (ev) {
          setPanelW(Math.max(120, startW + (ev.clientX - startX)));
          setPanelH(Math.max(60, startH + (ev.clientY - startY)));
        };
        var up = function () {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      };

      // ---- node timestamp -> a readable stamp (helpers live at module scope so the
      // language-sensitive formatting has exactly one home) ----
      // ---- best-effort node time across common field names ----
      var getNodeTime = function (node) {
        var d = node && node.data;
        if (!d) return "";
        var t = d.time !== undefined ? d.time : (d.createdAt !== undefined ? d.createdAt : d.timestamp);
        return fmtStampOf(t);
      };

      // ---- group headings by conversation turn (node.location.turn) ----
      var groups = react.useMemo(function () {
        var result = [];
        var current = null;
        var turnTimes = {};
        var turnUserKey = {};
        var turnUserText = {};
        var turnUserFull = {};
        if (!order || !nodes) return result;
        var seen = {};
        // A turn's group is anchored by EVERY node that belongs to it — the user
        // message, its assistant steps, and the terminal `turn-error` the host
        // publishes when a request never produced a reply. Without the error node a
        // timed-out turn had no time and no headings, so it was dropped here and the
        // host outline re-listed it as "未加载" even though it was fully loaded.
        var anchorKind = function (kind) { return kind === "user" || kind === "assistant-step" || kind === "turn-error"; };
        // first pass: per-turn time — the LAST message of the turn wins (end time);
        // also remember each turn's user message key + first-line preview + full text
        for (var i = 0; i < order.length; i++) {
          var k0 = order[i];
          var n0 = nodes.get(k0);
          if (!n0 || !anchorKind(n0.kind)) continue;
          var l0 = n0.location;
          var tid0 = l0 && (l0.kind === "turn" || l0.kind === "step") && l0.turn ? l0.turn.turn : null;
          if (tid0 === null) continue;
          seen[k0] = true;
          var info0 = nodeInfo(k0, n0);
          if (n0.kind === "user" && turnUserKey[tid0] === undefined) {
            turnUserKey[tid0] = k0;
            turnUserText[tid0] = previewText(info0.text, 30);
            turnUserFull[tid0] = info0.text;
          }
          var t0 = getNodeTime(n0);
          if (t0) turnTimes[tid0] = t0;
        }
        // second pass: group assistant headings + full reply texts by turn, and
        // record a turn's terminal failure so the outline can say WHY it is empty
        for (var j = 0; j < order.length; j++) {
          var key = order[j];
          var node = nodes.get(key);
          if (!node || !anchorKind(node.kind)) continue;
          var loc = node.location;
          var turnId = loc && (loc.kind === "turn" || loc.kind === "step") && loc.turn ? loc.turn.turn : null;
          var sameGroup = current !== null && current.turn === turnId;
          if (!sameGroup) {
            current = {
              turn: turnId,
              time: turnId !== null ? (turnTimes[turnId] || "") : "",
              userKey: turnId !== null ? (turnUserKey[turnId] || "") : "",
              userText: turnId !== null ? (turnUserText[turnId] || "") : "",
              userFull: turnId !== null ? (turnUserFull[turnId] || "") : "",
              failure: null,
              msgs: [],
              headings: []
            };
            result.push(current);
          }
          seen[key] = true;
          if (node.kind === "turn-error") {
            // the host's terminal failure row: the turn ended without a reply, so
            // the outline shows the reason instead of pretending it is unloaded
            if (current.failure === null) {
              current.failure = {
                key: key,
                message: (node.data && node.data.message) || "",
                code: (node.data && node.data.code) || ""
              };
            }
            continue;
          }
          if (node.kind !== "assistant-step") continue;
          var info = nodeInfo(key, node);
          current.msgs.push({ key: key, text: info.text });
          for (var k = 0; k < info.headings.length; k++) {
            current.headings.push({
              level: info.headings[k].level,
              title: info.headings[k].title,
              key: key,
              idx: k,
              sub: info.headings[k].sub,
              preview: info.headings[k].preview
            });
          }
        }
        pruneNodeInfo(seen);
        // keep a turn when it has headings, a time, a loaded prompt or a failure —
        // turns without headings still get a standalone time entry (click to jump)
        var ready = result.filter(function (g) {
          return g.headings.length > 0 || g.time !== "" || g.userKey !== "" || g.failure !== null;
        });
        if (outlineTurns === null) return ready;
        // ---- merge the whole-log turn index ---------------------------------
        // Loaded groups keep their order (a group whose node carries no turn
        // location stays where it was found); every turn the paged window has not
        // loaded yet becomes an "unloaded" entry in the gap where it belongs, so
        // the outline covers the whole session and heading-less turns stay
        // reachable by number. Preview text comes from the projection and is
        // bounded by it (host-side 50/120 character budgets).
        var merged = [];
        var li = 0;
        for (var ei = 0; ei < outlineTurns.length; ei++) {
          var entry = outlineTurns[ei];
          while (li < ready.length && (ready[li].turn === null || ready[li].turn < entry.turn)) {
            merged.push(ready[li]);
            li++;
          }
          if (li < ready.length && ready[li].turn === entry.turn) continue; // emitted above
          merged.push({
            turn: entry.turn,
            seq: entry.seq,
            ghost: true,
            time: "",
            userKey: "",
            userText: entry.prompt,
            userFull: "",
            failure: null,
            msgs: [],
            headings: [],
            preview: entry.response
          });
        }
        while (li < ready.length) { merged.push(ready[li]); li++; }
        return merged;
      }, [order, nodes, outlineTurns, langKey]);
      // first time content appears, scroll the list to the bottom (newest).
      // NOTE: must stay BELOW the `groups` memo — a deps array is evaluated
      // during render, so reading `groups` before that `var` is assigned would
      // freeze the deps at 0 and the effect would only ever run on mount.
      react.useEffect(function () {
        if (didInitScroll.current || !listRef.current || groups.length === 0) return;
        didInitScroll.current = true;
        listRef.current.scrollTop = listRef.current.scrollHeight;
      }, [groups.length]);
      // A live handle on the newest group list, for callbacks that outlive their
      // render (the "did that turn actually page in?" verdict below).
      var groupsLiveRef = react.useRef(groups);
      groupsLiveRef.current = groups;
      // A top arrival asked the host for one page: when that page LANDs, extend the
      // window over the turns that just became real (never over a placeholder). The
      // reader sees exactly what loaded, and the wheel does not run ahead of the data.
      react.useEffect(function () {
        if (!pendingRevealRef.current) return;
        var top = groups.length - visibleCount;
        var run = 0;
        while (run < PAGE_SIZE && top - 1 - run >= 0 && groups[top - 1 - run] && !groups[top - 1 - run].ghost) run++;
        if (!run) return;                 // the page has not landed yet
        pendingRevealRef.current = false;
        var el = listRef.current;
        if (el) holdPlace(el);
        setVisibleCount(Math.min(groups.length, visibleCount + run));
      }, [groups, visibleCount]);
      react.useEffect(function () {
        return function () {
          if (keepPlaceRafRef.current) cancelAnimationFrame(keepPlaceRafRef.current);
        };
      }, []);
      // One history-rebuild retry per session after a jump that never landed.
      // Hooks must sit ABOVE every early return (this panel returns null for an
      // empty conversation) or React aborts with #310.
      var jumpRetryRef = react.useRef(false);
      react.useEffect(function () { jumpRetryRef.current = false; }, [sessionId]);
      // Remembers a far-back ghost turn that was clicked once: the second click
      // within a few seconds is the reader confirming the big history load.
      var farJumpRef = react.useRef(null);
      react.useEffect(function () { farJumpRef.current = null; }, [sessionId]);
      // The "back to the newest row" button follows the list's real geometry, and a
      // bottom can be reached WITHOUT a scroll event: older turns page in, a search
      // replaces the rows, the panel is resized, the panel is expanded/collapsed.
      // Also must stay below `groups` (deps arrays read the vars eagerly).
      react.useEffect(function () {
        syncAtBottom(listRef.current);
      }, [groups.length, query, visibleCount, panelW, panelH, open]);
      // Mount diagnostic: the host capabilities this panel actually reached
      // (whole-log turn index + jump loader). SILENT by default — a normal console
      // should stay clean — and switched on from the plugin-configuration card
      // ("print the mount diagnostic"), which persists the flag in the host settings
      // document. Kept because it is the fastest way to tell "the host has no
      // turnOutline projection" apart from "the jump-loader bridge is broken".
      var mountLogRef = react.useRef(false);
      react.useEffect(function () {
        if (mountLogRef.current) return;
        if (!prefsStore.get().debug) return; // the host has not answered yet, or it is off
        mountLogRef.current = true;
        console.log("[dsh-quick-toc] panel mounted · turnOutline=" +
          (outlineTurns ? outlineTurns.length + " turns" : "unavailable") +
          " · jumpLoader=" + jumpLoaderState() +
          " · lang=" + activeLang + (langPref === "auto" ? " (auto)" : "") +
          " · prefs=" + JSON.stringify(prefsStore.get()));
        // `prefs` too: the host snapshot answers after mount, so a switch turned on in
        // the card prints on the spot instead of asking for a reload
      }, [outlineTurns, prefs]);

      // Locator fallback for a turn the jump loader just paged in: once the paged
      // window covers the turn, OUR OWN rebuilt outline has a loaded group for it,
      // which carries that turn's node keys — that path does not depend on the host
      // keeping a `data-chat-turn` attribute on the row.
      //
      // NOTE: this hook pair lives HERE, with the other hooks, and NOT next to the
      // function that reads it further down. Hooks must run on EVERY render: the
      // panel bails out early while the conversation is still empty (no groups), so a
      // hook declared after that return is skipped on the empty render and added back
      // on the next one — "Rendered more hooks than during the previous render"
      // (React #310), which killed the panel exactly when a session went from empty
      // to loaded.
      var groupsRef = react.useRef([]);
      react.useEffect(function () { groupsRef.current = groups; }, [groups]);

      var groupTrees = react.useMemo(function () {
        return groups.map(function (g) {
          if (levels.length === 6) return buildTree(g.headings, g.time);
          var kept = [];
          for (var i = 0; i < g.headings.length; i++) {
            if (levelSet[g.headings[i].level]) kept.push(g.headings[i]);
          }
          return buildTree(kept, g.time);
        });
      }, [groups, levels, levelSet]);
      // pagination slice: the latest `visibleCount` groups
      var shownGroups = groups.slice(Math.max(0, groups.length - visibleCount));
      var shownTrees = groupTrees.slice(groupTrees.length - shownGroups.length);

      // the ticks: one per H1/H2/H3 entry the list actually renders. The window
      // starts at the first shown group, so the ruler never claims a place for a
      // row that is not in the DOM (the reader can see every tick it draws).
      var barFirstGi = Math.max(0, groups.length - visibleCount);
      var barTicks = react.useMemo(function () {
        var all = [];
        for (var k = 0; k < shownGroups.length; k++) {
          var gi = barFirstGi + k;
          var g = shownGroups[k];
          if (!g || g.ghost || !g.headings) continue;
          var added = 0;
          for (var hi = 0; hi < g.headings.length; hi++) {
            var h = g.headings[hi];
            var lv = Math.min(6, Math.max(1, h.level || 1));
            if (lv > 3) continue;   // H4 and deeper stay out of the ruler
            all.push({ key: h.key, idx: h.idx, gi: gi, level: lv, title: h.title || "" });
            added++;
          }
          // keep at least one tick per turn that has any H1/H2
          if (!added && g.headings.length) {
            var first = g.headings[0];
            all.push({ key: first.key, idx: first.idx, gi: gi, level: Math.min(6, Math.max(1, first.level || 1)), title: first.title || "" });
          }
        }
        return all;
      }, [shownGroups, barFirstGi]);
      // A very long window can hold thousands of headings. Up to BAR_CAP every heading
      // gets its own slot (the tape grows instead of dropping any); beyond it the set is
      // sampled evenly by index, because a DOM node per heading rewritten on every
      // scroll frame is what makes the lane expensive.
      var BAR_CAP = 400;
      var barSlice = barTicks;
      if (barTicks.length > BAR_CAP) {
        var thinStep = barTicks.length / BAR_CAP;
        var keptTicks = [];
        for (var ck = 0; ck < BAR_CAP; ck++) keptTicks.push(barTicks[Math.min(barTicks.length - 1, Math.round(ck * thinStep))]);
        barSlice = keptTicks;
      }
      // The tape is laid out from the rendered window only (barSlice, capped above): the
      // layout pass gives every heading a slot at least TICK_MIN_GAP apart, and the tape
      // slides inside its clipped window when the slots do not all fit. Nothing here
      // reads row geometry any more, so a scroll never forces a layout read.
      react.useLayoutEffect(function () {
        layoutScrollBar(listRef.current);
      }, [open, sheetOpen, barMode, groups.length, visibleCount, shownGroups.length, activeGroup,
        sheetColW, marksCol, panelW, panelH, prefs.density, levels, barTicks]);
      var scrollBarEl = groups.length ? react_jsx_runtime.jsx("div", {
        ref: barHostRef,
        className: "dqt-bar",
        "data-dqt-bar": barMode,
        style: {
          // An in-flow column immediately right of the list: when the search or
          // bookmarks column is pushed in, the list gives up width and the lane
          // follows by ordinary layout — no percentages, no stray overlap.
          position: "relative",
          flex: "0 0 " + barLane + "px",
          alignSelf: "stretch",
          width: barLane,
          // The lane sits right beside the outline and nearly on the panel's own rim:
          // the reader asked for the mark to hug both sides, in the panel and across
          // the curtain alike (this is the ONE gap constant for the lane).
          marginRight: Math.round(4 * barScale),
          boxSizing: "border-box",
          zIndex: 3,
          pointerEvents: "none"
        },
        children: [
          // the ruler: a clipped window over the sliding tape
          react_jsx_runtime.jsx("div", {
            key: "tapewrap",
            style: {
              position: "absolute",
              top: BAR_INSET_TOP,
              bottom: BAR_BOTTOM_GAP,
              left: barMode === "band" ? 5 : 0,
              width: barTickW,
              // the slots are laid out inside this window; a tape taller than it slides
              // behind this clip, exactly like a scrollbar's track
              overflow: "hidden"
            },
            children: react_jsx_runtime.jsx("div", {
              ref: barTapeRef,
              "data-dqt-tape": "on",
              "data-dqt-ticks": String(barSlice.length),
              style: { position: "absolute", left: 0, top: 0, width: barTickW, height: "100%" },
              children: barSlice.map(function (t, ti) {
                var w = Math.round((t.level === 1 ? 10 : (t.level === 2 ? 6 : 3)) * barScale);   // H1 long, H2 medium, H3 a dot
                return react_jsx_runtime.jsx("div", {
                  "data-dqt-tick": String(t.level),
                  "data-dqt-tick-pos": String(ti),
                  title: t.title,
                  onClick: function () { jump(t.key, t.idx); },
                  style: {
                    position: "absolute",
                    left: 0,
                    top: 0,          // placed by layoutScrollBar: one slot per heading
                    height: 10,
                    width: barTickW,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    pointerEvents: "auto",
                    cursor: "pointer"
                  },
                  children: react_jsx_runtime.jsx("span", {
                    style: {
                      display: "block",
                      width: w,
                      height: 2,
                      borderRadius: 1,
                      // neutral until layoutScrollBar knows which rows are in view
                      background: "rgba(128,128,128,0.32)",
                      opacity: 0.8
                    }
                  })
                }, "tick-" + ti);
              })
            })
          }),
          // the marker: a rounded bar (wider in the curtain) or a frame around the ruler
          react_jsx_runtime.jsx("div", {
            key: "thumb",
            ref: barThumbRef,
            "data-dqt-barthumb": barMode,
            onPointerDown: onBarDown,
            onPointerMove: onBarMove,
            onPointerUp: onBarUp,
            onPointerCancel: onBarUp,
            onMouseEnter: function () { setBarHot(true); },
            onMouseLeave: function () { if (!barDragRef.current) setBarHot(false); },
            style: barMode === "band"
              ? {
                position: "absolute",
                left: 0,
                // a 2px gap to the panel's own rim: the band hugs the right edge, as
                // close as its 1px outline allows
                right: 2,
                top: BAR_INSET_TOP,
                height: 60,
                borderRadius: 7,
                // the same material as the current-turn box on the left, so the two
                // read as one family
                background: barHot ? "rgba(79,140,255,0.16)" : "rgba(79,140,255,0.10)",
                boxShadow: barHot ? "inset 0 0 0 1px rgba(79,140,255,0.65)" : "inset 0 0 0 1px rgba(79,140,255,0.40)",
                // the frame does not grow on hover: it becomes more solid instead
                transition: "background-color 0.14s ease, box-shadow 0.14s ease",
                pointerEvents: "auto",
                cursor: "pointer",
                touchAction: "none"
              }
              : {
                position: "absolute",
                right: 4,
                top: BAR_INSET_TOP,
                width: 12,
                height: 24,
                display: "flex",
                alignItems: "stretch",
                justifyContent: "flex-end",
                pointerEvents: "auto",
                cursor: "pointer",
                touchAction: "none"
              },
            children: barMode === "band" ? null : react_jsx_runtime.jsx("span", {
              "data-dqt-barvis": "bar",
              style: {
                display: "block",
                // wide enough that the rounded caps are actually visible, and the
                // curtain gets a thicker one; hovering makes it thicker still
                width: (sheetOpen ? 6 : 4) + (barHot ? 2 : 0),
                height: "100%",
                borderRadius: 999,
                background: C.accent,
                opacity: 0.95,
                boxShadow: barHot ? "0 0 0 5px rgba(79,140,255,0.10)" : "none",
                transition: "width 0.14s ease, box-shadow 0.14s ease"
              }
            })
          })
        ]
      }) : null;


      // the group currently being read (the turn under the middle of the
      // CONVERSATION viewport) stays bright in the outline; others are dimmed.
      // Every node key of every loaded group -> its group index: mapping ONLY the
      // heading-bearing messages meant a turn with no markdown headings had no
      // entry at all, so a jump that landed on it (the host's own turn rail, for
      // one) could never light up or follow in the outline.
      var keyToGroup = react.useMemo(function () {
        var m = {};
        for (var i = 0; i < groups.length; i++) {
          var g = groups[i];
          if (g.ghost) continue; // no loaded rows to match
          if (g.userKey) m[g.userKey] = i;
          if (g.failure) m[g.failure.key] = i;
          for (var j = 0; j < g.headings.length; j++) {
            m[g.headings[j].key] = i;
          }
          for (var k = 0; k < g.msgs.length; k++) {
            m[g.msgs[k].key] = i;
          }
        }
        return m;
      }, [groups]);

      // ancestor path of every heading occurrence (used by the search result rows):
      // id -> { path, title, level, gi }
      var headingPaths = react.useMemo(function () {
        var byId = {};
        var lastTitle = {};
        for (var gi = 0; gi < groups.length; gi++) {
          var g = groups[gi];
          for (var j = 0; j < g.headings.length; j++) {
            var h = g.headings[j];
            for (var deeper = h.level + 1; deeper <= 6; deeper++) lastTitle[deeper] = undefined;
            var parts = [];
            for (var up = 1; up < h.level; up++) {
              if (lastTitle[up]) parts.push(lastTitle[up]);
            }
            parts.push(h.title);
            byId[headingId(h)] = { path: parts.join(" › "), title: h.title, level: h.level, gi: gi };
            lastTitle[h.level] = h.title;
          }
        }
        return byId;
      }, [groups]);

      // search result rows: one row per matched heading/message (with an
      // occurrence count), carrying its heading path, turn time and a snippet.
      var resultRows = react.useMemo(function () {
        var fq = foldQuery(query);
        if (!fq) return [];
        // cross-session scope lists HOST hits instead of local ones: the local list
        // (and the in-chat highlight it drives) stays out of the way.
        if (searchScope === "cross") return [];
        var needle = { folded: fq }; // one folded query, reused for every text
        var rows = [];
        var index = {};
        var push = function (row, n) {
          var id = row.key + "#" + (row.idx === undefined ? "-" : row.idx);
          var known = index[id];
          if (known !== undefined) { known.count += n; return; }
          row.count = n;
          index[id] = row;
          rows.push(row);
        };
        for (var gi = 0; gi < groups.length; gi++) {
          var g = groups[gi];
          // a turn the paged window has not loaded: searchable through the host
          // outline's bounded previews, and clicking it pages the turn in first
          if (g.ghost) {
            if (searchScope === "full" || promptsView) {
              var gtext = (g.userText || "") + "\n" + (g.preview || "");
              var ng = countOccurrences(gtext, needle, fuzzy);
              if (ng > 0) {
                push({
                  gi: gi, key: "", idx: undefined,
                  title: previewText(g.userText || g.preview || "", 40),
                  level: 0, path: "", time: "",
                  snippet: snippetAround(g.preview || g.userText || "", fq, 36, fuzzy),
                  ghost: true, turn: g.turn, seq: g.seq, prompt: true
                }, ng);
              }
            }
            continue;
          }
          // the 提问 filter: only prompt rows survive (the old questions-only
          // toggle's job, now as a search filter)
          for (var j = 0; j < (promptsView ? 0 : g.headings.length); j++) {
            var h = g.headings[j];
            var nh = countOccurrences(h.title, needle, fuzzy);
            if (nh > 0) {
              var hp = headingPaths[headingId(h)];
              push({
                gi: gi, key: h.key, idx: h.idx, title: h.title, level: h.level,
                // the subtitle identifies same-titled headings ("which one?")
                path: hp ? hp.path : "", time: g.time, snippet: h.sub || ""
              }, nh);
            }
          }
          if (searchScope === "full" || promptsView) {
            var nu = g.userKey && g.userFull ? countOccurrences(g.userFull, needle, fuzzy) : 0;
            if (nu > 0) {
              push({
                gi: gi, key: g.userKey, idx: undefined, title: previewText(g.userFull, 40),
                level: 0, path: "", time: g.time, snippet: snippetAround(g.userFull, fq, 36, fuzzy),
                prompt: true
              }, nu);
            }
            for (var m = 0; m < (promptsView ? 0 : g.msgs.length); m++) {
              var msg = g.msgs[m];
              if (!msg.text) continue;
              var nm = countOccurrences(msg.text, needle, fuzzy);
              if (nm === 0) continue;
              push({
                gi: gi, key: msg.key, idx: undefined, title: previewText(msg.text, 40),
                level: 0, path: "", time: g.time, snippet: snippetAround(msg.text, fq, 36, fuzzy)
              }, nm);
            }
            // a failed turn's provider message is searchable too — "timed out" must
            // find the turns it killed
            if (g.failure && g.failure.message && !promptsView) {
              var nf = countOccurrences(g.failure.message, needle, fuzzy);
              if (nf > 0) {
                push({
                  gi: gi, key: g.failure.key, idx: undefined, title: previewText(g.failure.message, 40),
                  level: 0, path: "", time: g.time, failed: true,
                  snippet: snippetAround(g.failure.message, fq, 36, fuzzy)
                }, nf);
              }
            }
          }
        }
        return rows;
      }, [groups, query, searchScope, headingPaths, fuzzy, promptsView]);
      // ---- auto-follow: which turn is the reader looking at -------------------
      // This used to hang off ONE scroll listener bound to the scrollport element
      // captured when the effect ran. DSH can replace that element (a jump that
      // repages the window remounts the list), and the listener then stays on the
      // detached node — the outline silently stops following. So it re-queries the
      // scrollport on every run, listens on the DOCUMENT in the capture phase
      // (scroll does not bubble; capture still sees every descendant), and keeps a
      // slow poll for programmatic anchor adjustments that emit no scroll event.
      //
      // The outline's own scroll is INSTANT and starts on the next frame: a following
      // rail that animates its way to the target reads as permanently one step behind.
      react.useEffect(function () {
        var followFrame = null;
        var followTimer = null;
        var lastRun = 0;
        // A long session's conversation holds thousands of message anchors, and reading a
        // rect for every one of them ~16x/s (plus the 250ms poll) is main-thread work that
        // GROWS with the session length — that is frame loss the reader notices after
        // leaving the app open for a long time. So the node list is cached and the scan
        // starts at the boundary seen last time: a handful of rects per update instead of
        // thousands. The cache is dropped when the port changes or its two ends change
        // (the host mounts and unmounts messages while it repages the window).
        var cachedSp = null, cachedRows = null, cachedCount = -1, cachedFirst = null, cachedLast = null;
        var cursor = 0;
        var rowsOf = function (sp) {
          var list = sp.querySelectorAll("[data-chat-anchor-key]");
          var first = list.length > 0 ? list[0].dataset.chatAnchorKey : null;
          var last = list.length > 0 ? list[list.length - 1].dataset.chatAnchorKey : null;
          if (sp !== cachedSp || list.length !== cachedCount || first !== cachedFirst || last !== cachedLast) {
            cachedSp = sp; cachedRows = list; cachedCount = list.length;
            cachedFirst = first; cachedLast = last; cursor = 0;
          }
          return cachedRows;
        };
        var update = function (force) {
          // a jump glide carries the conversation past many turns; following each
          // transient position would make the rail sprint through the whole
          // outline (wild jumps on rapid consecutive clicks), so hold still while
          // one is in flight — the poll syncs the rail to the landing afterwards
          if (glide) return;
          // scroll frames are hot and a document-level capture listener sees every
          // scroll in the app; the rail only changes when a different turn crosses
          // the viewport, so cap the row measurement. While the panel is COLLAPSED
          // (or handed to the curtain) nothing on screen can change, so the cap goes
          // way up — but the scan still runs, because it is also what remembers the
          // reader's position.
          var now = Date.now();
          var gap = panelVisibleRef.current ? 60 : 800;
          if (!force && now - lastRun < gap) return;
          lastRun = now;
          if (!chatViewRef.current) return;
          var sp = document.querySelector("[data-conversation-scroll]");
          if (!sp) return;
          var lr = sp.getBoundingClientRect();
          var vTop = lr.top;
          var vBottom = lr.top + lr.height;
          var rows = rowsOf(sp);
          if (!rows || rows.length === 0) return;
          if (cursor > rows.length - 1) cursor = rows.length - 1;
          if (cursor < 0) cursor = 0;
          var cr = rows[cursor].getBoundingClientRect();
          while (cr.bottom <= vTop && cursor + 1 < rows.length) { cursor++; cr = rows[cursor].getBoundingClientRect(); }
          while (cr.bottom > vTop && cursor > 0) {
            var pr = rows[cursor - 1].getBoundingClientRect();
            if (pr.bottom <= vTop) break;
            cursor--; cr = pr;
          }
          var actives = [];
          var seen = {};
          for (var i = cursor; i < rows.length; i++) {
            var r = rows[i].getBoundingClientRect();
            if (r.top >= vBottom) break;   // document order: nothing below is visible either
            var k = rows[i].dataset.chatAnchorKey;
            var gi = keyToGroup[k];
            if (gi !== undefined && !seen[gi]) { seen[gi] = true; actives.push(gi); }
          }
          var sig = actives.slice().sort().join(",");
          if (sig === activeSigRef.current) return;
          activeSigRef.current = sig;
          setActiveGroup(actives);
          if (actives.length === 0) return;
          // remember where the reader is (debounced): the topmost visible turn, with
          // its start seq so a later restore can page it back in
          var giSave = actives[0];
          if (groups[giSave]) savePosition(groups[giSave]);
          // pause right after the reader touched the outline themselves —
          // otherwise paging older turns gets yanked back to the newest group.
          // (A scroll the follow performs itself must not count as a touch: it
          // stamps programScrollRef first, and the scroll handler lets a
          // programmatic scroll through without refreshing the quiet window.)
          if (Date.now() - outlineTouchRef.current <= 1500) return;
          var gi0 = actives[0];
          setVisibleCount(function (prev) {
            var need = groups.length - gi0 + 3;
            return Math.max(prev, Math.min(groups.length, need));
          });
          if (followFrame) cancelAnimationFrame(followFrame);
          if (followTimer) clearTimeout(followTimer);
          var place = function () {
            var el = listRef.current;
            if (!el) return;
            var node = el.querySelector('[data-group-idx="' + gi0 + '"]');
            if (!node) return;
            // The turn being read goes to the TOP of the list. This used to CENTRE it, which is
            // why the follow stopped "a little short of the bottom": for the newest turn the
            // centre is above the end of the list, so the scroll landed half a viewport early.
            // Aligning to the top needs no clamp at all — the list's own end does the work.
            // (Rects are visual; the factor turns the delta back into the scroller's units.)
            var delta = (node.getBoundingClientRect().top - el.getBoundingClientRect().top) / liveZoom();
            if (Math.abs(delta) > 1) {
              markProgramScroll();
              el.scrollTop = el.scrollTop + delta;
              // the anchor must now describe THIS position, or the height-change
              // compensation re-aligns to where the list was before the follow moved it
              sampleAnchor(el);
            }
          };
          followFrame = requestAnimationFrame(function () { followFrame = requestAnimationFrame(place); });
          followTimer = setTimeout(place, 90); // the row may only exist after the expansion commits
        };
        update(true);
        document.addEventListener("scroll", update, { passive: true, capture: true });
        var poll = setInterval(function () { update(true); }, 250);
        return function () {
          document.removeEventListener("scroll", update, { capture: true });
          clearInterval(poll);
          if (followFrame) cancelAnimationFrame(followFrame);
          if (followTimer) clearTimeout(followTimer);
        };
      }, [keyToGroup]);

      // ---- search matches ----
      // "title" scope: heading titles only; "full" scope: also the user
      // message and every AI reply text of each turn.
      // Every occurrence counts (multiple hits inside one message = multiple
      // matches), so the n/N counter reflects the real total.
      var matches = react.useMemo(function () {
        var fq = foldQuery(query);
        if (!fq) return [];
        // cross-session scope: the host owns the searching, so there are no local
        // matches — no n/N stepping and no keyword highlight in this conversation.
        if (searchScope === "cross") return [];
        var needle = { folded: fq };
        var out = [];
        for (var gi = 0; gi < groups.length; gi++) {
          var g = groups[gi];
          if (g.ghost) {
            if (searchScope === "full" || promptsView) {
              var gtext = (g.userText || "") + "\n" + (g.preview || "");
              var ng = countOccurrences(gtext, needle, fuzzy);
              for (var cg = 0; cg < ng; cg++) {
                out.push({ gi: gi, title: g.userText || "", key: "", idx: undefined, ghost: true, turn: g.turn, seq: g.seq, prompt: true });
              }
            }
            continue;
          }
          // the 提问 filter keeps only the prompts: heading and reply hits stay
          // out of the stepping list, so n/N counts what the results show
          for (var j = 0; j < (promptsView ? 0 : g.headings.length); j++) {
            var h = g.headings[j];
            var n = countOccurrences(h.title, needle, fuzzy);
            for (var c = 0; c < n; c++) {
              out.push({ gi: gi, title: h.title, key: h.key, idx: h.idx });
            }
          }
          if (searchScope === "full" || promptsView) {
            if (g.userKey && g.userFull) {
              var nu = countOccurrences(g.userFull, needle, fuzzy);
              if (nu > 0) {
                // one preview per message, not one per occurrence
                var uTitle = previewText(g.userFull, 30);
                for (var cu = 0; cu < nu; cu++) {
                  out.push({ gi: gi, title: uTitle, key: g.userKey, idx: undefined, prompt: true });
                }
              }
            }
            for (var m = 0; m < (promptsView ? 0 : g.msgs.length); m++) {
              var msg = g.msgs[m];
              if (!msg.text) continue;
              var nm = countOccurrences(msg.text, needle, fuzzy);
              if (nm > 0) {
                var mTitle = previewText(msg.text, 30);
                for (var cm = 0; cm < nm; cm++) {
                  out.push({ gi: gi, title: mTitle, key: msg.key, idx: undefined });
                }
              }
            }
          }
        }
        return out;
      }, [groups, query, searchScope, fuzzy, promptsView]);

      // which result row holds the current (n/N) occurrence (needs `matches`)
      var activeResultRow = -1;
      if (resultRows.length > 0 && matches.length > 0) {
        var acc = 0;
        var target = matchIdx % matches.length;
        for (var ri = 0; ri < resultRows.length; ri++) {
          acc += resultRows[ri].count;
          if (target < acc) { activeResultRow = ri; break; }
        }
      }

      // ---- cross-session query: debounce, abort the superseded one ------------
      // 320ms of quiet keeps a fast typist from spending the host's search budget
      // on prefixes; the previous request is aborted, and an aborted reply is
      // dropped (a late answer for an older query must not overwrite the new one).
      react.useEffect(function () {
        var q = query.trim();
        var clearPending = function () {
          if (crossTimerRef.current) { clearTimeout(crossTimerRef.current); crossTimerRef.current = null; }
        };
        if (searchScope !== "cross" || q === "") {
          if (crossAbortRef.current) { crossAbortRef.current.abort(); crossAbortRef.current = null; }
          clearPending();
          setCross(function (cur) {
            return (cur.phase === "idle" && cur.rows.length === 0) ? cur : { phase: "idle", rows: [], more: false, error: "" };
          });
          return;
        }
        var sessions = hostSessions();
        if (!sessions || typeof sessions.search !== "function") {
          setCross({ phase: "error", rows: [], more: false, error: T("search.cross.unavailable") });
          return;
        }
        clearPending();
        crossTimerRef.current = setTimeout(function () {
          crossTimerRef.current = null;
          if (crossAbortRef.current) crossAbortRef.current.abort();
          var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
          crossAbortRef.current = ctl;
          setCross({ phase: "loading", rows: [], more: false, error: "" });
          var started;
          try {
            started = sessions.search(q, ctl ? ctl.signal : undefined);
          } catch (e) {
            setCross({ phase: "error", rows: [], more: false, error: String(e && e.message ? e.message : e) });
            return;
          }
          Promise.resolve(started).then(function (result) {
            if (ctl && ctl.signal.aborted) return;
            if (!result || result.ok !== true) {
              var msg = (result && result.error && result.error.message) ? String(result.error.message) : "unknown error";
              // The deployment default is an index that is never opened, and the host
              // says so in engineering terms. Say what it means for the reader instead,
              // and keep the host's own words available for the "any other error" case.
              if (/SESSION_QUERY_SEARCH_DISABLED|session search is disabled|openAt/i.test(msg)) {
                msg = T("search.cross.disabled");
              }
              setCross({ phase: "error", rows: [], more: false, error: msg });
              return;
            }
            var value = result.value || {};
            var items = Array.isArray(value.items) ? value.items : [];
            var rows = [];
            var hidden = 0;
            for (var i = 0; i < items.length; i++) {
              var it = items[i];
              if (!it || typeof it.sessionId !== "string") continue;
              // never offer a hit the panel could not open (archived, unlisted,
              // subagent child): the index covers every persisted session on disk
              if (!crossHitAllowed(it.sessionId)) { hidden += 1; continue; }
              rows.push({ sessionId: it.sessionId, snippet: typeof it.snippet === "string" ? it.snippet : "" });
            }
            setCross({ phase: "done", rows: rows, more: value.hasMore === true, error: "", hidden: hidden });
          }, function (e) {
            if (ctl && ctl.signal.aborted) return;
            setCross({ phase: "error", rows: [], more: false, error: String(e && e.message ? e.message : e) });
          });
        }, 320);
      }, [searchScope, query, langKey]);

      // leaving the panel unmounts it: abort an in-flight host search
      react.useEffect(function () {
        return function () {
          if (crossAbortRef.current) crossAbortRef.current.abort();
          if (crossTimerRef.current) clearTimeout(crossTimerRef.current);
        };
      }, []);

      // clicking a cross-session hit: switch the session, then leave the keyword for
      // the panel that comes up (see pendingLocate) — the host hit has no seq, so the
      // jump happens on the other side, after the same search runs there.
      //
      // Two dialects again: rc.2 switches sessions with `sessions.open(id)`, while the
      // alpha moved that decision to the workspace navigation service
      // (`uiWorkspace.openSession(target)`) and dropped `open` from the session service
      // altogether. Both are optional lookups, so whatever the host offers is used and a
      // host offering neither says so instead of doing nothing.
      var openSessionById = function (id) {
        var uiWorkspace = hostUiWorkspace();
        if (uiWorkspace && typeof uiWorkspace.openSession === "function") {
          uiWorkspace.openSession(id);
          return true;
        }
        var sessions = hostSessions();
        if (sessions && typeof sessions.open === "function") {
          sessions.open(id);
          return true;
        }
        return false;
      };
      var canOpenSession = function () {
        var uiWorkspace = hostUiWorkspace();
        if (uiWorkspace && typeof uiWorkspace.openSession === "function") return true;
        var sessions = hostSessions();
        return !!(sessions && typeof sessions.open === "function");
      };
      var openCrossHit = function (hitSessionId) {
        if (!canOpenSession()) {
          showBanner(T("search.cross.unavailable"));
          return;
        }
        // the list/archive set can change between the search and the click
        if (!crossHitAllowed(hitSessionId)) {
          showBanner(T("search.cross.goneHit"));
          return;
        }
        pendingLocate = { sessionId: hitSessionId, query: query.trim(), at: Date.now() };
        if (query.trim() !== "") commitSearchHist(query.trim(), searchScope);
        try {
          openSessionById(hitSessionId);
        } catch (e) {
          pendingLocate = null;
          showBanner(T("search.cross.error") + String(e && e.message ? e.message : e));
          return;
        }
        showBanner(T("search.cross.switched"));
      };

      // the arriving side of that hand-off: prefill the keyword in full-text scope,
      // then jump to the first row that really contains it. Best effort by design —
      // the spot may sit in history this window has not paged in, so a grace period
      // ends in an honest "not loaded yet" banner rather than a silent nothing.
      var locateTimerRef = react.useRef(null);
      react.useEffect(function () {
        var req = pendingLocate;
        if (!req) return;
        if (req.sessionId !== sessionId || !req.query) return;
        if (Date.now() - req.at > 15000) { pendingLocate = null; return; }
        if (query !== req.query) { setQuery(req.query); setSearchScope("full"); return; }
        if (searchScope !== "full") { setSearchScope("full"); return; }
        if (resultRows.length === 0) {
          if (!locateTimerRef.current) {
            locateTimerRef.current = setTimeout(function () {
              locateTimerRef.current = null;
              if (pendingLocate === req) {
                pendingLocate = null;
                showBanner(T("search.cross.noSpot"));
              }
            }, 2600);
          }
          return;
        }
        if (locateTimerRef.current) { clearTimeout(locateTimerRef.current); locateTimerRef.current = null; }
        pendingLocate = null;
        var pick = 0;
        for (var i = 0; i < resultRows.length; i++) {
          var r = resultRows[i];
          if (((r.title || "") + " " + (r.snippet || "")).indexOf(req.query) >= 0) { pick = i; break; }
        }
        goToRow(pick);
      }, [sessionId, query, searchScope, resultRows]);

      // The result list follows the outline's convention: OLDEST hit at the top,
      // NEWEST at the bottom, and a fresh search starts scrolled to the bottom —
      // scroll UP from there to walk back through earlier hits. The newest hit is
      // also made the current one, so the highlighted row is the one on screen
      // (otherwise n/N points at a row that is off-view).
      var searchPosRef = react.useRef("");
      react.useEffect(function () {
        var q = query.trim();
        if (searchPosRef.current === q) return;
        searchPosRef.current = q;
        if (!q) { setHint(""); return; }
        var el = listRef.current;
        if (el) { markProgramScroll(); el.scrollTop = el.scrollHeight; }
        // cross-session scope: the list is host hits, so neither the n/N cursor nor
        // the "scroll up for older messages" hint applies
        if (searchScope === "cross") { setHint(""); return; }
        if (matches.length > 0) setMatchIdx(matches.length - 1);
        // arm the "scroll up for older messages" hint: the result list only covers
        // what the window holds, and older turns are one upward scroll away
        setHint(canLoadOlder() ? "more" : "");
      }, [query, matches.length, searchScope]);

      // keep the outline filled: after opening the panel or dragging it taller,
      // the latest page may be shorter than the list viewport, leaving dead space
      // below the newest group. Grow the window until the content fills the height
      // (or every group is already shown). Outline mode only — the search list
      // grows with its matches.
      react.useEffect(function () {
        if (query.trim() !== "") return;
        var el = listRef.current;
        if (!el || el.clientHeight === 0) return;
        if (el.scrollHeight - el.clientHeight > 4) return; // content overflows: nothing blank below
        if (visibleCount >= groups.length) return;
        setVisibleCount(Math.min(groups.length, visibleCount + PAGE_SIZE));
      }, [groups.length, visibleCount, panelW, panelH, open, query]);

      // keep the current row in view while stepping with Enter
      react.useEffect(function () {
        if (!query.trim() || activeResultRow < 0) return;
        var el = listRef.current;
        if (!el || !el.querySelector) return;
        var node = el.querySelector('[data-result-idx="' + activeResultRow + '"]');
        if (!node) return;
        var er = node.getBoundingClientRect();
        var lr2 = el.getBoundingClientRect();
        if (er.top < lr2.top + 2) el.scrollTop += er.top - lr2.top - 2;
        else if (er.bottom > lr2.bottom - 2) el.scrollTop += er.bottom - lr2.bottom + 2;
      }, [activeResultRow, query]);

      // ---- crowded header: squeeze the middle, then scroll sideways -----------
      // Four fixed-size controls share one header row. While there is room, the
      // flexible spacer between the two pairs takes up the slack; once the controls
      // would touch, the spacer is already at zero and the row becomes a sideways
      // scroll strip — the wheel scrolls it, and the grab bar above fades out because
      // there is no slack left to signal. Declared BEFORE the "nothing to show" return
      // below, so the hook count never depends on the data (the React #310 lesson).
      var headerRef = react.useRef(null);
      var _sCrowd = react.useState(false);
      var crowded = _sCrowd[0];
      var setCrowded = _sCrowd[1];
      // A scale change moves the box's LOCAL lengths while `zoom` itself cannot
      // animate: that single render skips the `left` transition instead of sliding.
      var prevZoom = react.useRef(zoom);
      var zoomJustChanged = prevZoom.current !== zoom;
      react.useEffect(function () { prevZoom.current = zoom; }, [zoom]);
      react.useEffect(function () {
        var el = headerRef.current;
        if (!el) return;
        var tight = el.scrollWidth > el.clientWidth + 1;
        setCrowded(function (prev) { return prev === tight ? prev : tight; });
      }, [open, panelW, zoom, dock, searchOpen, groups.length]);
      react.useEffect(function () {
        var el = headerRef.current;
        if (!el) return;
        // `crowded` is captured here and the listener is re-attached whenever it
        // changes, so the hot path (every wheel event) reads no layout at all —
        // measuring scrollWidth per event would force a synchronous layout.
        if (!crowded) return;
        var onWheel = function (e) {
          var d = e.deltaY !== 0 ? e.deltaY : e.deltaX;
          if (!d) return;
          el.scrollLeft += d;
          e.preventDefault(); // the transcript behind must not scroll instead
          e.stopPropagation();
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return function () { el.removeEventListener("wheel", onWheel); };
      }, [open, crowded, groups.length]);

      // ---- remember the reading position --------------------------------------
      // Saved: the turn the reader is actually looking at (the first group crossing
      // the conversation viewport, the same signal the rail follows), written 700ms
      // after the scrolling stops. Restored: once per session mount, quietly — a
      // position that can no longer be paged in is forgotten rather than announced.
      var restoreDoneRef = react.useRef(false);
      var restoreQuietRef = react.useRef(0);
      var posTimerRef = react.useRef(null);
      var rememberRef = react.useRef(true);
      rememberRef.current = !!prefs.remember;
      // the auto-loader's switch, mirrored for the same reason: its retry fires from an
      // older render's closure, and turning the setting off must stop it immediately
      autoLoadRef.current = false;   // manual only
      // Is any of the outline actually on screen? The follow scan is cheap now, but while
      // the panel sits collapsed there is no point measuring at scroll-frame rate.
      panelVisibleRef.current = !!(open || sheetOpen);
      react.useEffect(function () { return function () { if (posTimerRef.current) clearTimeout(posTimerRef.current); }; }, []);
      react.useEffect(function () { return function () { if (autoTimerRef.current) clearTimeout(autoTimerRef.current); }; }, []);
      // `g` is the outline group the reader is looking at (its turn AND its start seq,
      // so the position can be paged back in later, not just jumped to while loaded)
      var savePosition = function (g) {
        if (!rememberRef.current) return;
        if (!g || typeof g.turn !== "number") return;
        if (Date.now() - restoreQuietRef.current < 2500) return;   // the restore's own scrolling
        if (posTimerRef.current) clearTimeout(posTimerRef.current);
        posTimerRef.current = setTimeout(function () {
          posTimerRef.current = null;
          writeReadPos(sessionId, g.turn, g.seq);
        }, 700);
      };

      // ---- keyboard cursor: paint + keep in view ------------------------------
      // Hooks MUST sit above the early return below (a conditional hook aborts the
      // whole panel with React #310); the helpers they call are defined later, which
      // is fine because the callbacks run after the render.
      react.useEffect(function () {
        var el = listRef.current;
        var rows = el && typeof el.querySelectorAll === "function"
          ? Array.prototype.slice.call(el.querySelectorAll("[data-nav-row]")) : [];
        if (navIdx >= rows.length) { setNavIdx(rows.length > 0 ? rows.length - 1 : -1); return; }
        for (var i = 0; i < rows.length; i++) {
          if (rows[i] && rows[i].classList && typeof rows[i].classList.toggle === "function") {
            rows[i].classList.toggle("dqt-nav", i === navIdx);
          }
        }
        if (navIdx >= 0 && navIdx < rows.length && el && typeof el.getBoundingClientRect === "function"
          && typeof rows[navIdx].getBoundingClientRect === "function") {
          var box = el.getBoundingClientRect();
          var rr = rows[navIdx].getBoundingClientRect();
          if (box && rr && typeof box.top === "number" && typeof rr.top === "number") {
            var factor = zoom > 0 ? zoom : 1;
            if (rr.top < box.top + 2) el.scrollTop -= (box.top + 2 - rr.top) / factor;
            else if (rr.bottom > box.bottom - 2) el.scrollTop += (rr.bottom - box.bottom + 2) / factor;
          }
        }
      }, [navIdx, groups, resultRows, cross, query, visibleCount, open, questionsOnly]);
      // live region: what the reader just did (search hits / results / cursor)
      react.useEffect(function () {
        if (!query.trim()) { setLiveText(""); return; }
        if (searchScope === "cross") {
          if (cross.phase === "loading") setLiveText(T("a11y.loading"));
          else if (cross.phase === "error") setLiveText(cross.error || T("a11y.crossEmpty"));
          else setLiveText(cross.rows.length > 0 ? Tp("a11y.results", { n: cross.rows.length }) : T("a11y.crossEmpty"));
          return;
        }
        if (matches.length > 0) setLiveText(Tp("a11y.hits", { n: (matchIdx % matches.length) + 1, total: matches.length }));
        else setLiveText(T("search.empty"));
      }, [query, searchScope, cross.phase, cross.rows.length, cross.error, matches.length, matchIdx, langKey]);

      // ---- restore the remembered position (once per session mount) -----------
      // Hooks must stay above the early return below. Runs after the first content
      // arrives; a stored turn that is already the newest (or within the newest two
      // groups) means there is nothing to restore, and a position older than
      // READ_POS_TTL_MS is dropped instead of resumed: coming back later, the reader
      // expects the newest messages, not an anchor from a previous sitting.
      react.useEffect(function () {
        if (restoreDoneRef.current) return;
        if (groups.length === 0) return;
        if (!chatViewActive) return;
        restoreDoneRef.current = true;
        if (!prefs.remember) return;
        var saved = readPos(sessionId);
        if (!saved) return;
        if (typeof saved.at === "number" && Date.now() - saved.at > READ_POS_TTL_MS) {
          clearReadPos(sessionId); // stale: open at the bottom, as if it were never saved
          return;
        }
        var newest = [];
        for (var i = Math.max(0, groups.length - 2); i < groups.length; i++) {
          if (typeof groups[i].turn === "number") newest.push(groups[i].turn);
        }
        if (newest.indexOf(saved.turn) >= 0) return;
        restoreQuietRef.current = Date.now();
        var gi = -1;
        for (var j = 0; j < groups.length; j++) {
          if (groups[j].turn === saved.turn) { gi = j; break; }
        }
        if (gi >= 0 && !groups[gi].ghost) {
          var g = groups[gi];
          var key = (g.msgs && g.msgs.length > 0) ? g.msgs[0].key
            : (g.userKey || (g.headings.length > 0 ? g.headings[0].key : ""));
          if (key) {
            jump(key, 0);
            revealGroupInOutline(gi);
            return;
          }
        }
        // Not in the loaded window (or nothing jumpable in it): page it in quietly.
        // The seq comes from the host outline — the stored entry may predate the seq
        // being written, and loadThrough(undefined) pages nowhere, so the restore used
        // to sit out its 8s deadline and then forget a position it could have resumed.
        var seq = typeof saved.seq === "number" ? saved.seq : null;
        if (seq === null) {
          for (var k = 0; k < groups.length; k++) {
            if (groups[k] && groups[k].turn === saved.turn && typeof groups[k].seq === "number") { seq = groups[k].seq; break; }
          }
        }
        openTurn(saved.turn, seq === null ? undefined : seq, true);
      }, [groups, prefs.remember, chatViewActive, sessionId]);

      // ---- holding the reader's place, before the browser paints ----------------
      // Every render can have changed the list's height: older rows revealed, a ghost
      // replaced by a whole real subtree, the host extending its window on its own. This
      // runs after React wrote the DOM and BEFORE the browser paints, which is the only
      // place the correction is invisible — the reader sees the new rows appear above the
      // viewport instead of seeing their own content pushed down and then snapped back.
      // It writes nothing when the anchor has not moved, so an idle list costs one
      // measurement per render and nothing else.
      // No dep array on purpose: the height can change for reasons this component does not
      // get told about (the host repaging its window changes the rows' heights without
      // necessarily changing the group list's identity), and the check is cheap — one
      // attribute query and one rect, and it writes nothing when the anchor has not moved.
      react.useLayoutEffect(function () {
        var el = listRef.current;
        if (el) restoreAnchor(el);
      });

      // ---- opening a surface: land on the turn being read ----------------------
      // ONE rule for both surfaces: what the reader is reading sits at the TOP of the list —
      // except when it is one of the newest turns, where the list cannot scroll any further and
      // the row therefore lands at the bottom. Nothing clamps it: the rule limits itself.
      // The docked panel used to just show wherever the list had last been left, which is
      // exactly why the two surfaces disagreed about where they open.
      //
      // Hooks stay above the early return; the helpers they call are assigned later
      // in the render body, which is fine because this runs after the render.
      var landOnReadingRow = function () {
        var el = listRef.current;
        if (!el) return undefined;
        // A reader who had not scrolled the outline is at its bottom, and opening the CURTAIN
        // must not move them: its container geometry changes wholesale, and the "hold the
        // anchor" correction would put a stale row back where it was — the list then sat a
        // little above the newest turn until the follow walked it down. Pin the bottom instead,
        // for this transition only, and skip the reveal (there is nothing to reveal to: they
        // are already reading the newest turn). The docked panel reshapes nothing — it opens
        // around a list that kept its geometry — so there it has nothing to pin.
        if (atBottomRef.current) {
          if (!sheetOpen) return undefined;
          anchorRef.current = null;          // no compensation against a stale anchor
          markProgramScroll();
          el.scrollTop = el.scrollHeight;
          syncAtBottom(el);
          var again = requestAnimationFrame(function () {   // ...and once more, after layout
            var el2 = listRef.current;
            if (!el2 || !atBottomRef.current) return;
            markProgramScroll();
            el2.scrollTop = el2.scrollHeight;
            syncAtBottom(el2);
            sampleAnchor(el2);
          });
          return function () { cancelAnimationFrame(again); };
        }
        var gi = activeGroup && activeGroup.length > 0 ? activeGroup[0] : -1;
        if (gi >= 0) revealGroupInOutline(gi);
        return undefined;
      };
      react.useEffect(function () {
        if (!sheetOpen) return undefined;
        var el = listRef.current;
        if (el && typeof el.focus === "function") el.focus();
        return landOnReadingRow();
      }, [sheetOpen]);
      // The docked panel obeys the same rule when the reader opens IT. Only its own open counts
      // (`open` false -> true): the curtain handing the panel back leaves `open` true, and there
      // the list keeps the place the reader was just looking at in the curtain.
      react.useEffect(function () {
        if (!open) return undefined;
        return landOnReadingRow();
      }, [open]);

      // Long-list virtualization must not run while a surface is ANIMATING. The
      // skip state of `content-visibility` is re-evaluated on the browser's own
      // layout passes, and the panel's open slide is a compositor-driven
      // transform — so a skipped list can stay blank through the whole slide and
      // only paint when it stops ("opens white, the text pops in when it lands").
      // The hold arms the moment the surface state flips and is released after
      // the animation window; the release's own re-render re-arms the skip.
      var virtReleaseRef = react.useRef(null);
      var virtHoldUntilRef = react.useRef(0);
      var virtSlot = react.useState(0);
      // the tick's VALUE is never read: the release's setter exists for its
      // re-render, which re-arms the skip after the animation window
      var setVirtTick = virtSlot[1];
      var surfaceKey = (open && !panelAside ? 1 : 0) + (sheetOpen ? 2 : 0);
      if (virtReleaseRef.current === null) {
        virtReleaseRef.current = surfaceKey; // the first paint is not an animation
      } else if (virtReleaseRef.current !== surfaceKey) {
        virtReleaseRef.current = surfaceKey;
        virtHoldUntilRef.current = Date.now() + VIRT_HOLD_MS;
        setTimeout(function () {
          virtHoldUntilRef.current = 0;
          setVirtTick(function (v) { return v + 1; });
        }, VIRT_HOLD_MS + 40);
      }
      var virtHold = Date.now() < virtHoldUntilRef.current;

      // ---- nothing to show without headings ----
      if (groups.length === 0) return null;

      // ---- geometry: ONE parked anchor; the dock side lives in the transform --------------
      // The box is parked at a single spot — off-area to the LEFT of the conversation — and
      // every position the panel takes (open, collapsed on either dock, handed to the
      // curtain) is a `transform` offset from there. Two reasons:
      //  * a dock switch then animates the TRANSFORM alone, so the panel travels across the
      //    screen on the compositor. Docking used to move `left` (which is not in the
      //    transition list): the box teleported to the other side while only the transform
      //    animated, so the panel vanished on one side and slid in from the other.
      //  * `left` must never be animated: it re-lays out the whole panel — header, toolbar
      //    and every rendered row — on every frame, and with a long session loaded that
      //    layout cannot keep up (the wipe ran while the slide stalled, and the panel
      //    flickered). Adding `left` to the transition for a dock switch was measured as
      //    "very laggy and flashing" for exactly this reason.
      // The COLLAPSED spot is per dock (left: the anchor itself; right: one panel width past
      // the open position), which is what makes the collapse fly out toward its own edge.
      // (The scale preference leaves all of this alone: it acts on the panel's inner box,
      // so the panel itself keeps the width and height the reader dragged.)
      var dockRight = dock === "right";
      // Keep the OPEN panel inside the window whatever the conversation area does.
      // The area is the host's to move: its transcript width grips rewrite the
      // column, a sidebar or another plugin's split view can shift or shrink it,
      // and the reader can also change the window itself. A panel pushed past the
      // edge takes its own header — and with it the only ✕ — out of reach, which
      // is the difference between "misplaced" and "cannot be closed any more".
      // (The collapsed panel is parked deliberately outside the area and is hidden
      // by its own clip, so only the open position is clamped.)
      var clampLeft = function (x) {
        // clamp against the width the panel will actually be drawn at (geoW, below):
        // the stored preference can exceed the window, and clamping to THAT put the
        // open edge in the wrong place
        return Math.max(8, Math.min(Math.max(8, window.innerWidth - geoW - 8), x));
      };
      // While the panel is being handed over to (or back from) the curtain it is
      // rendered at its COLLAPSED geometry, so the same transform/clip transition that
      // serves open/collapse also serves the handoff: no teleport, no flash.
      var geoOpen = open && !panelAside;
      // The panel is docked AT the area's edge. When the stored width cannot fit beside
      // it, the WIDTH gives way for this render — never the position. Moving the open
      // panel inwards (the old fallback, via clampLeft) both covered the sidebar and
      // shortened the collapse below the panel's own width, so the tuck line stopped
      // agreeing with the line the panel came back out of: the panel appeared to close
      // to one place and reopen from another. The stored preference is untouched, so a
      // wider window brings the chosen width back.
      // Right dock used to budget 48px more than the left one: that gap held the chat's
      // own turn rail, which lived on this side. Since DSH 0.3 the rail sits on the LEFT
      // (and is hidden while the panel exists — see applyNavCss), so both docks now
      // budget the same 16px of margin and open 8px inside the area's edge.
      var geoW = Math.max(120, Math.min(panelW,
        dockRight
          ? window.innerWidth - (viewport ? viewport.right : 0) - 16
          : window.innerWidth - (viewport ? viewport.left : 0) - 16));
      // Parked against the area, one panel width further out.
      var anchorLeft = viewport ? viewport.left - geoW - 8 : -(geoW + 48);
      var openLeft;
      if (dockRight) {
        // RIGHT dock: keep the panel's VISIBLE right edge pinned at the SAME
        // line when collapsed as when expanded (the expand edge is correct).
        var openRight = window.innerWidth - (viewport ? viewport.right : 0) - 8 - geoW;
        openLeft = clampLeft(openRight);
      } else {
        // LEFT dock open (left dock is the confirmed-correct reference — untouched)
        openLeft = clampLeft(viewport ? viewport.left + 8 : 8);
      }
      // A collapse finishes at the line it started from. The area we park against can be
      // re-measured while the panel is still sliding away — the host rewrites it when the
      // transcript lays out, and the window itself can change — and aiming at the new
      // numbers mid-flight lands the panel somewhere other than the edge it came out of
      // (measured: with the area re-measured during the collapse, the last visible strip
      // sat at 1396 instead of the 1526 line the panel had slid out from). So the
      // open -> closed step freezes the edge the collapse heads for, and the next open —
      // which reads the area afresh — picks up the new geometry. A dock switch cancels the
      // freeze: that is the reader asking for the other side, not a re-measure. The first
      // render arms nothing: a panel that was never open has no edge to hold, and pinning
      // the pre-measurement fallback would leave the closed box where no such panel goes.
      if (geoOpenRef.current === null) {
        geoOpenRef.current = geoOpen;
      } else if (geoOpenRef.current !== geoOpen) {
        geoOpenRef.current = geoOpen;
        geoHoldRef.current = geoOpen ? 0 : Date.now() + COLLAPSE_HOLD_MS;
        geoSnapRef.current = geoOpen ? null : { anchorLeft: anchorLeft, openLeft: openLeft, dock: dock };
        // remember the line it is going into, so the next expansion can come back out
        // of exactly that line (see below)
        if (!geoOpen) lastLineRef.current = { openLeft: openLeft, dock: dock, w: window.innerWidth, h: window.innerHeight };
      }
      var geoFrozen = geoSnapRef.current !== null && geoSnapRef.current.dock === dock
        && Date.now() < geoHoldRef.current;
      if (geoFrozen) {
        anchorLeft = geoSnapRef.current.anchorLeft;
        openLeft = geoSnapRef.current.openLeft;
      } else {
        // The host re-measures its area between the two legs (a slow beat), and a few
        // pixels of drift there is what made the panel reopen slightly to the RIGHT of
        // the place it had tucked into. While the drift is small the line it went into
        // wins — over BOTH legs, so the tuck line and the open line are the same
        // number. A larger difference means the reader really moved something (the
        // sidebar, the window), and the fresh measurement wins instead.
        var lastLine = lastLineRef.current;
        if (lastLine && lastLine.dock === dock
            && lastLine.w === window.innerWidth && lastLine.h === window.innerHeight
            && Math.abs(lastLine.openLeft - openLeft) <= 24
            && lastLine.openLeft !== openLeft) {
          openLeft = lastLine.openLeft;
          // travel becomes geoW + 16 again, so `anchorLeft + clip` (the tuck line)
          // evaluates to this same line
          anchorLeft = openLeft - geoW - 16;
        }
      }
      var openOffset = openLeft - anchorLeft;
      var parkedOffset = dockRight ? (openLeft + geoW) - anchorLeft : 0;
      var panelLeft = anchorLeft;
      var panelOffset = geoOpen ? openOffset : parkedOffset;
      var panelTransform = panelOffset === 0 ? "none" : "translateX(" + zLen(panelOffset) + ")";
      var vMaxH = viewport ? Math.max(200, viewport.height - 28) : "72vh";
      // same reasoning vertically: the draggable offset is stored in localStorage
      // and can outlive the layout it was chosen for
      var baseTopPx = Math.max(8, Math.min(
        Math.max(8, window.innerHeight - 120),
        (viewport ? viewport.top + 14 : window.innerHeight * 0.12) + panelY
      ));
      // the collapsed handle's vertical position (a 0..1 ratio of the conversation
      // area — 0 pins the handle to the BOTTOM, 1 to the top; 0.5 = centred, which is
      // exactly the previous fixed position)
      var handlePos = isFinite(Number(prefs.handle)) ? Math.min(1, Math.max(0, Number(prefs.handle))) : 0.5;
      var handleFromTop = 1 - handlePos; // the setting counts from the bottom up

      // ---- panel top drag bar ----
      var onHandleDown = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (e.button !== 0) return;
        var startY = e.clientY;
        var origY = panelY;
        var move = function (ev) {
          var next = origY + (ev.clientY - startY);
          next = Math.max(-(viewport ? viewport.top : 0), Math.min(window.innerHeight - 90, next));
          setPanelY(next);
        };
        var up = function () {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      };
      var handleBright = function (on) {
        // while the header is crowded the grab hint stays hidden even on hover
        if (handleRef.current) handleRef.current.style.opacity = crowded ? "0" : (on ? "1" : "0.35");
      };

      // ---- jump: glide to the exact heading element ---------------------------
      // The glide is the browser's own smooth scrolling. It runs off the wall
      // clock, not off a frame count, so it takes the same time on a 60Hz and on
      // a 240Hz panel, and it coasts to a stop instead of stopping dead. Three
      // guards, each one learned from a real failure:
      //   * DSH holds the transcript at the bottom. A jump upward has to step out
      //     of that 25px stick zone first, or the compensation scroll that comes
      //     with it undoes the jump.
      //   * A long jump makes the host page history in, which moves the target
      //     while the animation is running, and the host's own compensation
      //     scrolls cancel the animation outright. So the landing is watched and
      //     the call re-issued — but only on a real drift (>40px) or a real stop
      //     (>400ms with less than a pixel of movement). A watchdog that cannot
      //     tell a slow start from a dead scroll re-issues on every tick, and
      //     then the jump never animates at all: this curve begins with almost no
      //     movement by design.
      //   * If a browser carries the call out as an instant jump (none seen; the
      //     check is cheap) the glide is drawn frame by frame instead, over a
      //     real-time duration for the same reason as above.
      // A short re-check after the landing keeps it honest while the host
      // finishes measuring; a newer jump retires the previous one; and the
      // auto-follow stays out of the way while one is in flight.
      var scrollTargetOf = function (el, sp) {
        var t = el.getBoundingClientRect().top - sp.getBoundingClientRect().top + sp.scrollTop - 20;
        var floor = Math.max(0, sp.scrollHeight - sp.clientHeight);
        return Math.max(0, Math.min(t, floor));
      };
      // The glide machinery is target-agnostic on purpose: the target is a live
      // function of the scrollport, so the same stick-zone lift, drift re-aim,
      // stall watchdog and landing re-checks serve both "put this heading at the
      // top" (jump) and "put this section's end at the visible bottom" (end jump).
      var glideToTarget = function (sp, getTarget) {
        var t0 = getTarget(sp);
        var floor = Math.max(0, sp.scrollHeight - sp.clientHeight);
        if (floor - sp.scrollTop <= 25 && Math.abs(t0 - sp.scrollTop) > 60) {
          sp.scrollTop = Math.max(0, floor - 26); // break the stick-to-bottom hold first
        }
        var from = sp.scrollTop;
        var dist = Math.abs(t0 - from);
        if (dist < 2) return;
        if (glide) glide.done = true; // a newer jump takes over
        var mine = { done: false };
        glide = mine;
        var aimed = t0;
        var drawn = false;
        var landed = false;

        // landed: hand control back to the auto-follow immediately — holding the
        // glide until the re-checks finish would delay the "currently reading"
        // highlight by ~1s. The re-checks keep running in the background; they
        // only nudge small offsets, which cannot re-trigger the wild rail chase.
        var land = function () {
          if (landed) return;
          landed = true;
          if (glide === mine) glide = null;
          var ticks = 0;
          var lastSign = 0;
          var iv = setInterval(function () {
            if (mine.done || (ticks += 1) > 3) { clearInterval(iv); return; }
            var next = getTarget(sp);
            var delta = next - sp.scrollTop;
            // Only ever nudge a SMALL drift, and never twice in a row in opposite
            // directions. The re-check exists to absorb the last few pixels while
            // the host finishes measuring; if the measurement itself swings (a
            // virtualized turn settling under the target) an unbounded correction
            // yanks the reader away from where they just landed and then back —
            // "it arrives and flashes back". A jump that really moved is a fresh
            // glide, not this one's business.
            if (Math.abs(delta) > 60) { clearInterval(iv); return; }
            var sign = delta > 0 ? 1 : (delta < 0 ? -1 : 0);
            if (sign !== 0 && lastSign !== 0 && sign !== lastSign) { clearInterval(iv); return; }
            if (Math.abs(delta) > 8) { sp.scrollTop = next; lastSign = sign; }
          }, 140);
        };

        // fallback: draw the glide ourselves, in real time, decelerating to a stop
        var draw = function () {
          if (drawn) return;
          drawn = true;
          var start = Math.abs(sp.scrollTop - aimed) <= 2 ? from : sp.scrollTop; // undo an instant jump
          // paced like the browser's own glide: ~0.7s for two screens, ~1.3s across a long session
          var dur = Math.min(1400, Math.max(300, 190 + Math.sqrt(Math.abs(aimed - start)) * 13));
          var started = Date.now();
          sp.scrollTop = start;
          var frame = function () {
            if (mine.done) { if (glide === mine) glide = null; return; }
            var k = Math.min(1, (Date.now() - started) / dur);
            var eased = 1 - (1 - k) * (1 - k); // quick off the mark, long coast to a stop
            var live = getTarget(sp); // the target's offset RIGHT NOW
            sp.scrollTop = start + (live - start) * eased;
            if (k < 1) requestAnimationFrame(frame);
            else land();
          };
          requestAnimationFrame(frame);
        };

        var aim = function (top) {
          aimed = top;
          if (drawn) return; // a drawn glide cannot be re-aimed through the browser
          if (smoothTeleports) { draw(); return; }
          try { sp.scrollTo({ top: top, behavior: "smooth" }); }
          catch (e) { sp.scrollTop = top; }
        };

        aim(t0);
        if (!smoothTeleports && dist > (sp.clientHeight || 400) * 1.5) {
          // one frame is enough to tell the two apart: an animation cannot have
          // covered that much ground yet, whereas a jump carried out at once is
          // already there and has to be drawn by hand from now on.
          requestAnimationFrame(function () {
            if (mine.done || drawn) return;
            if (Math.abs(sp.scrollTop - t0) <= 2) { smoothTeleports = true; draw(); }
          });
        }

        var lastTop = from;
        var lastMove = Date.now();
        var stalls = 0;
        var watch = setInterval(function () {
          if (mine.done || glide !== mine || drawn) { clearInterval(watch); return; }
          var live = getTarget(sp);
          var top = sp.scrollTop;
          if (Math.abs(live - aimed) > 40) { aim(live); lastTop = top; lastMove = Date.now(); return; }
          if (Math.abs(top - aimed) <= 2) { clearInterval(watch); land(); return; }
          if (Math.abs(top - lastTop) > 1) { lastTop = top; lastMove = Date.now(); stalls = 0; return; }
          if (Date.now() - lastMove > 400) { // cancelled, or the call never took
            stalls += 1;
            if (stalls >= 2) draw();
            aim(aimed);
            lastMove = Date.now();
          }
        }, 120);
      };

      var glideTo = function (el) {
        var sp = el.closest ? el.closest("[data-conversation-scroll]") : null;
        if (!sp) return;
        glideToTarget(sp, function (s) { return scrollTargetOf(el, s); });
      };

      var jump = function (key, idx) {
        var row = findRow(key);
        if (!row) return;
        var el = row;
        if (idx !== undefined && idx !== null) {
          var hs = row.querySelectorAll("h1, h2, h3, h4, h5, h6");
          if (hs.length > 0) el = hs[Math.min(idx, hs.length - 1)] || row;
        }
        glideTo(el);
      };

      // ---- jump to the END of a section ----------------------------------------
      // Every outline row and every group header also carries a small "to the
      // section's end" control at its far right. The landing is the boundary where
      // that content stops: for a heading the first subsequent heading of the same
      // or a higher level, never past the end of its own turn; for a group header
      // the end of the turn. The boundary is set down just above the sticky
      // composer seat (its height rides in --dsh-composer-height) so the section's
      // tail is actually on screen instead of hidden underneath the input box.
      // Everything shares the target-agnostic glide, so a long end jump gets the
      // same stick-zone lift, drift re-aim and landing re-checks as a normal jump.
      var endLimitOf = function (el, sp) {
        var spTop = sp.getBoundingClientRect().top;
        var elTop = el.getBoundingClientRect().top;
        // Everything returned here is SCROLLER-relative (viewport offset + scrollTop):
        // endTargetTop works in scroller coordinates, and mixing the two frames made
        // the landing miss by exactly one scrollTop — measured in the browser, the
        // section it was aiming at ended up thousands of pixels BELOW the viewport.
        var base = sp.scrollTop - spTop;
        var limit = null; // scroller-relative y where this entry's content stops
        if (el.tagName && /^H[1-6]$/.test(String(el.tagName))) {
          var lvl = Number(String(el.tagName).slice(1));
          var hs = sp.querySelectorAll("h1, h2, h3, h4, h5, h6");
          for (var i = 0; i < hs.length; i++) {
            var h = hs[i];
            if (h === el) continue;
            if (h.getBoundingClientRect().top <= elTop + 1) continue;
            if (Number(String(h.tagName).slice(1)) > lvl) continue; // a child, not a boundary
            limit = h.getBoundingClientRect().top + base;
            break;
          }
        }
        var turnEl = el.closest ? el.closest("[data-chat-turn]") : null;
        if (turnEl) {
          var tb = turnEl.getBoundingClientRect().bottom + base;
          if (limit === null || tb < limit) limit = tb;
        }
        return limit;
      };
      var endTargetTop = function (limit, sp) {
        var floor = Math.max(0, sp.scrollHeight - sp.clientHeight);
        if (limit === null) return floor; // nothing bounds it: the very end of the content
        var seat = parseInt(getComputedStyle(sp).getPropertyValue("--dsh-composer-height"), 10) || 0;
        var t = limit - (sp.clientHeight - seat) + 28;
        return Math.max(0, Math.min(t, floor));
      };
      var endJumpRow = function (key, idx) {
        var row = findRow(key);
        if (!row) return;
        var el = row;
        if (idx !== undefined && idx !== null) {
          var hs = row.querySelectorAll("h1, h2, h3, h4, h5, h6");
          if (hs.length > 0) el = hs[Math.min(idx, hs.length - 1)] || row;
        }
        var sp = el.closest ? el.closest("[data-conversation-scroll]") : null;
        if (!sp) return;
        glideToTarget(sp, function (s) { return endTargetTop(endLimitOf(el, s), s); });
      };
      // A group header's control lands on the end of the WHOLE turn: the bottom of
      // the turn's LAST message (the failure row for a failed turn), so the reader
      // ends up at the bottom of the model's reply.
      // It deliberately does NOT go through the [data-chat-turn] element. Measured in
      // the browser: that attribute matches a small marker (0-80px tall in the
      // sessions probed) whose bottom sits thousands of pixels away from the reply it
      // names — the last group's marker ran 637->717 in the viewport while that
      // group's message ran 3539->3984, so anchoring to it dropped the reader nowhere
      // near the group they clicked.
      var endJumpTurn = function (lastKey) {
        var row = lastKey ? findRow(lastKey) : null;
        if (!row) return;
        var sp = row.closest ? row.closest("[data-conversation-scroll]") : null;
        if (!sp) return;
        glideToTarget(sp, function (s) {
          // scroller-relative (+ scrollTop): re-evaluated on every tick
          var base = row.getBoundingClientRect().bottom + s.scrollTop - s.getBoundingClientRect().top;
          return endTargetTop(base, s);
        });
      };

      // ---- unloaded turns: page history to the turn, then land on it ----------
      // The host turn outline carries each turn's `turn/start` seq and the session
      // face's loadThrough(seq) is the documented jump loader ("page history
      // backwards until the window covers seq"). Once it resolves the turn's nodes
      // exist, so we poll briefly for its row — the native turn rail waits for the
      // same settle.
      var turnRow = function (turn) {
        try {
          return document.querySelector('[data-chat-turn="' + String(turn) + '"]');
        } catch (e) {
          return null;
        }
      };

      // reads the outline groups via the ref declared with the other hooks above
      var loadedGroupRow = function (turn) {
        var list = groupsRef.current || [];
        for (var i = 0; i < list.length; i++) {
          var g = list[i];
          if (g.ghost || g.turn !== turn) continue;
          var key = (g.msgs && g.msgs.length > 0) ? g.msgs[0].key : g.userKey;
          var row = key ? findRow(key) : null;
          if (row) return row;
        }
        return null;
      };

      var landOnTurn = function (turn) {
        var tries = 0;
        var step = function () {
          tries++;
          var row = turnRow(turn) || loadedGroupRow(turn);
          if (row) {
            glideTo(row);
            // a jump that started from a search hit keeps the hit highlighted
            if (query.trim()) {
              clearHighlights();
              highlightRow(row, query.trim(), 0, fuzzy, C.accentRgb);
            }
            return;
          }
          if (tries < 100) setTimeout(step, 80);
        };
        setTimeout(step, 40);
      };

      // returns false when the host exposes no jump loader (older DSH builds)
      var turnLanded = function (turn) {
        var list = groupsLiveRef.current || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].turn === turn && !list[i].ghost) return true;
        }
        return false;
      };
      var openTurn = function (turn, seq, quiet) {
        var sessions = hostSessions();
        if (!sessions) {
          console.warn("[dsh-quick-toc] ctx.get(\"sessions\") returned nothing: this host has no session service, cannot open turn " + turn);
          if (!quiet) showBanner(T("turn.loadFailed"));
          return false;
        }
        var binding = typeof sessions.binding === "function" ? sessions.binding(sessionId) : null;
        var face = binding && binding.session;
        if (!face || typeof face.loadThrough !== "function") {
          console.warn("[dsh-quick-toc] session " + String(sessionId) + " exposes no loadThrough jump loader, cannot open turn " + turn);
          if (!quiet) showBanner(T("turn.loadFailed"));
          return false;
        }
        // The loader silently no-ops when the host considers the window complete
        // (`hasMore === false`) — that is DEFINITIVE evidence this turn can never be
        // paged in, so it gets an honest banner. Every other state (session still
        // opening, a page pull in flight) is transient: the ladder below keeps asking.
        // A host that exposes no page state at all is asked as before.
        //
        // Measured in the browser: right after a session is (re)opened the face reports
        // `openState: "loading"` WITH `hasMore: false` — the history window has simply
        // not been read yet. Taking that as definitive dropped a perfectly good
        // remembered position (the restore forgot it and left the reader wherever the
        // app happened to be), so `hasMore === false` only counts once the face says the
        // session is actually open.
        var state = { open: face.openState, more: face.hasMore, base: face.baseSeq };
        var sessionSettled = face.openState === undefined || face.openState === "open";
        var cannotPage = face.hasMore === false && sessionSettled;
        if (cannotPage) {
          console.warn("[dsh-quick-toc] jump loader cannot page to turn " + turn + " (seq " + seq + "): openState="
            + String(state.open) + ", hasMore=" + String(state.more) + ", baseSeq=" + String(state.base)
            + " — the outline names more turns than this host will page in");
        }
        setHoverCard(null);
        // picking a row in the sheet hands the reader back to the conversation
        if (sheetOpen) closeSheet();
        // The host pages history back to the target turn by walking events.prepend
        // page by page and committing the pages ONLY at the end (prependWindow).
        // A far-back turn in a long session therefore legitimately takes tens of
        // seconds to load. A fixed 8s deadline used to call face.resync() in the
        // middle of that trip, which ABORTS the in-flight load and reopens the
        // session at the newest window ? throwing away every page fetched so far
        // and starting over. Measured on a 733-turn session (78 MB): clicking a turn
        // ~600 turns back hit the 8s deadline, resynced, and the jump never arrived.
        //
        // So the clock is a STALL deadline: while the host's loader reports a jump
        // or an older page in flight, keep waiting ? a sticky banner says history
        // is loading, so the wait reads as progress instead of a dead click. Only
        // an idle loader for STALL_MS, or a hard ceiling, counts as given up. The
        // once-per-session resync-and-retry stays as the last resort.
        var STALL_MS = 8000;
        var CEILING_MS = 180000;
        var landed = false;
        var landingIssued = false;
        var loadingBanner = false;
        var loadingTimer = null;
        var loaderBusy = function () {
          if (face.historyLoadStatus === "loading") return true;
          if (face.loadingOlder === true) return true;
          if (face.jumpPromise !== null && face.jumpPromise !== undefined) return true;
          return false;
        };
        var stopLoadingBanner = function () {
          if (loadingTimer !== null) { clearTimeout(loadingTimer); loadingTimer = null; }
          if (loadingBanner) { loadingBanner = false; clearBanner(); }
        };
        var finish = function () {
          if (landed) return;
          landed = true;
          stopLoadingBanner();
          landOnTurn(turn);
        };
        var giveUp = function () {
          stopLoadingBanner();
          // a restore is a convenience, not a promise: it never banners, it just
          // forgets the position so it cannot nag on every open
          if (quiet) { clearReadPos(sessionId); return; }
          // last resort, once per session: rebuild the history source and retry
          if (jumpRetryRef.current) { showBanner(T("turn.loadFailed")); return; }
          jumpRetryRef.current = true;
          console.warn("[dsh-quick-toc] turn " + turn + " did not page in; resyncing the history window and retrying once");
          var rebuilt;
          try {
            rebuilt = typeof face.resync === "function" ? face.resync() : null;
          } catch (e) {
            rebuilt = Promise.reject(e);
          }
          Promise.resolve(rebuilt).then(function () {
            if (!quiet) { loadingBanner = true; showBanner(T("turn.loading"), true); }
            return face.loadThrough(seq);
          }).then(function () {
            stopLoadingBanner();
            landOnTurn(turn);
            setTimeout(function () {
              if (!turnLanded(turn)) {
                console.warn("[dsh-quick-toc] resync retry did not land turn " + turn);
                showBanner(T("turn.loadFailed"));
              }
            }, 2500);
          }, function (err) {
            stopLoadingBanner();
            console.warn("[dsh-quick-toc] resync retry failed:", err);
            showBanner(T("turn.loadFailed"));
          });
        };
        if (cannotPage) {
          if (quiet) clearReadPos(sessionId);
          else showBanner(T("turn.noMoreHistory"));
          return true;
        }
        // A ghost turn can sit many turns behind the loaded window. The host pages
        // history back to it in ONE loadThrough trip whose pages are only committed
        // at the end: measured on the 733-turn session (78 MB), jumping ~600 turns
        // back took the renderer from ~0.1 GB to over 4 GB and left the page
        // unresponsive for minutes. The host's own incremental paging (scrolling up
        // → loadOlder, one small page at a time) stays responsive at ~150 MB after
        // ten pages, but a single trip this far is not something to fire on one
        // click. Turns more than FAR_TURNS behind the oldest loaded turn need a
        // second click within 6 s to confirm; a remembered-position restore simply
        // forgets the position instead of forcing the load.
        var FAR_TURNS = 100;
        var farDistanceOf = function () {
          var list = groupsLiveRef.current || [];
          var oldest = null;
          for (var i = 0; i < list.length; i++) {
            var g = list[i];
            if (!g.ghost && typeof g.turn === "number" && (oldest === null || g.turn < oldest)) oldest = g.turn;
          }
          if (oldest === null || typeof turn !== "number") return 0;
          return Math.max(0, oldest - turn);
        };
        var farAway = farDistanceOf();
        if (farAway > FAR_TURNS) {
          if (quiet) { clearReadPos(sessionId); return true; }
          var armed = farJumpRef.current;
          var nowFar = Date.now();
          if (!(armed && armed.turn === turn && nowFar - armed.at < 6000)) {
            farJumpRef.current = { turn: turn, at: nowFar };
            console.warn("[dsh-quick-toc] turn " + turn + " is " + farAway + " turns behind the loaded window; waiting for a second click");
            showBanner(Tp("turn.farLoad", { n: farAway }));
            return true;
          }
          farJumpRef.current = null;
        }
        if (!quiet) {
          // a click that lands instantly must not flash the banner
          loadingTimer = setTimeout(function () {
            loadingTimer = null;
            if (landed) return;
            loadingBanner = true;
            showBanner(T("turn.loading"), true);
          }, 250);
        }
        var idleSince = 0;
        var ceilingAt = Date.now() + CEILING_MS;
        var ask = function () {
          if (turnLanded(turn)) { finish(); return; }
          // same guard as above: a "not open yet" face is asked again rather than
          // written off (its hasMore is still the placeholder value)
          var settledNow = face.openState === undefined || face.openState === "open";
          if (face.hasMore === false && settledNow) {
            stopLoadingBanner();
            if (quiet) clearReadPos(sessionId);
            else showBanner(T("turn.noMoreHistory"));
            return;
          }
          if (loaderBusy()) idleSince = 0;
          else if (idleSince === 0) idleSince = Date.now();
          if ((idleSince !== 0 && Date.now() - idleSince > STALL_MS) || Date.now() > ceilingAt) { giveUp(); return; }
          try {
            Promise.resolve(face.loadThrough(seq)).then(function () {
              if (turnLanded(turn)) { finish(); return; }
              // the page is still arriving: let the landing helper start retrying for
              // the row (it gives up on its own), and keep the ask-ladder running
              if (!landingIssued) { landingIssued = true; landOnTurn(turn); }
            }, function (err) {
              console.warn("[dsh-quick-toc] loadThrough failed:", err);
            });
          } catch (e) {
            console.warn("[dsh-quick-toc] loadThrough threw:", e);
          }
          setTimeout(ask, 400);
        };
        // first ask immediately (a click must reach the loader in the same task it
        // happened); the retries ride the ladder
        ask();
        return true;
      };

      // reveal one group inside the outline list (shared by Enter-stepping and by
      // jumps into a turn that had to be loaded first)
      // Put a group's row at the TOP of the list, instantly. The previous way —
      // `scrollIntoView({ behavior: "smooth", block: "nearest" })` — only scrolled the minimum
      // distance (so the row could end up anywhere in the viewport, which reads as "the jump is
      // not accurate") and it ANIMATED there, which is the scroll the reader saw when opening
      // the panel or the curtain.
      //
      // Aligning to the top is also self-limiting, which is why it needs no special case: on the
      // newest turn the list simply cannot scroll further, so `scrollTop` clamps at the end and
      // that row lands exactly at the bottom.
      var alignGroupToTop = function (gi) {
        var el = listRef.current;
        if (!el) return false;
        var node = el.querySelector('[data-group-idx="' + gi + '"]');
        if (!node) return false;
        // the rects are visual: divide by the live factor before writing a scroll offset
        var delta = (node.getBoundingClientRect().top - el.getBoundingClientRect().top) / liveZoom();
        if (Math.abs(delta) > 0.5) {
          markProgramScroll();
          el.scrollTop = el.scrollTop + delta;
        }
        // Either way this placement is the reader's new reality: the anchor must not
        // drag the list back to where it sat before (the curtain's re-layout makes the
        // old anchor look "pushed" and the compensation would undo the landing).
        sampleAnchor(el);
        return true;
      };
      var revealGroupInOutline = function (gi) {
        setVisibleCount(function (prev) {
          return Math.max(prev, Math.min(groups.length, groups.length - gi));
        });
        // the row may only exist once the commit has happened, so retry across the next frames
        alignGroupToTop(gi);
        requestAnimationFrame(function () {
          alignGroupToTop(gi);
          requestAnimationFrame(function () { alignGroupToTop(gi); });
        });
      };

      // jump to the n-th match, cycling; also reveal the group in the outline.
      // ONE smooth scroll straight to the current occurrence (no competing
      // scrolls): highlight first, then position the mark at the upper-middle
      var goToMatch = function (n) {
        if (matches.length === 0) return;
        var i = ((n % matches.length) + matches.length) % matches.length;
        setMatchIdx(i);
        var m = matches[i];
        var q = query.trim();
        clearHighlights();
        if (m.ghost) {
          // the hit lives in a turn the paged window has not loaded: page it in
          // and land on it (landOnTurn re-applies the highlight there)
          openTurn(m.turn, m.seq);
          revealGroupInOutline(m.gi);
          return;
        }
        var r = findRowStrict(m.key);
        if (r && q) {
          // occurrence index within the target message (consecutive in matches)
          var occ = 0;
          for (var p = i - 1; p >= 0 && matches[p].key === m.key; p--) occ++;
          highlightRow(r, q, occ, fuzzy, C.accentRgb);
          var markEl = r.querySelector(".dqt-current");
          var sp = r.closest ? r.closest("[data-conversation-scroll]") : null;
          if (sp && markEl) {
            var target = markEl.getBoundingClientRect().top - sp.getBoundingClientRect().top + sp.scrollTop - sp.clientHeight * 0.35;
            // stick-to-bottom nudge (same as jump): break the 25px floor hold
            var floor = Math.max(0, sp.scrollHeight - sp.clientHeight);
            if (floor - sp.scrollTop <= 25 && Math.abs(target - sp.scrollTop) > 60) {
              sp.scrollTop = Math.max(0, floor - 26);
            }
            sp.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
          } else {
            jump(m.key, m.idx);
          }
        } else {
          jump(m.key, m.idx);
        }
        revealGroupInOutline(m.gi);
      };

      // clicking result row `i` = make its FIRST occurrence the current match, so
      // it highlights + scrolls exactly like Enter stepping does (rows are deduped
      // one-per-message, so row i starts at the sum of the previous rows' counts)
      var goToRow = function (i) {
        var start = 0;
        for (var k = 0; k < i && k < resultRows.length; k++) start += resultRows[k].count;
        // picking a result is a committed search too
        if (query.trim() !== "") commitSearchHist(query.trim(), searchScope);
        goToMatch(start);
      };

      // ---- circular icon button (glyph optical offset: ox/oy px) ----
      var iconBtn = function (onClick, tip, glyph, fontSize, offset, size) {
        var ox = offset ? (offset.x || 0) : 0;
        var oy = offset ? (offset.y || 0) : 0;
        var box = size || 24;
        return react_jsx_runtime.jsx("button", {
          onClick: onClick,
          style: {
            width: box,
            height: box,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            cornerShape: "round",
            background: "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))",
            border: "none",
            color: C.muted,
            cursor: "pointer",
            fontSize: fontSize || 13,
            lineHeight: "1",
            padding: 0,
            flex: "none",
            transition: "background 0.18s ease, color 0.18s ease"
          },
          title: tip,
          onMouseEnter: function (e) {
            e.currentTarget.style.background = "var(--dsw-alias-interactive-bg-active, rgba(79,140,255,0.24))";
            e.currentTarget.style.color = C.accent;
          },
          onMouseLeave: function (e) {
            e.currentTarget.style.background = "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))";
            e.currentTarget.style.color = C.muted;
          },
          children: react_jsx_runtime.jsx("span", {
            style: {
              display: "inline-block",
              lineHeight: 1,
              transform: "translate(" + ox + "px," + oy + "px)"
            },
            children: glyph
          })
        });
      };

      // ---- panel ----
      // what the module-scope render helpers need from this render
      var renderExtra = {
        paths: headingPaths,
        fuzzy: fuzzy,
        onOpenTurn: openTurn,
        hoverStart: hoverStart,
        hoverEnd: hoverEnd,
        // B: which rows carry a bookmark (the flag layer reads this)
        isMarked: isMarked,
        // B: the ribbon's colour, resolved here to a concrete hex (see renderItem)
        markColor: (ACCENTS[normAccent(prefs.accent)] || ACCENTS.blue).dot,
        // right-click on a row: pin its preview / jump to the end of its section
        rowMenu: openRowMenu,
        // the curtain is wide: rows switch to a one-line, multi-part layout that
        // puts the section's opening text out to the right instead of under the
        // title (see renderItem / renderResultRow)
        wide: sheetOpen,
        // compact density: tighten the row rhythm so more of the outline is on
        // screen (see renderGroups / renderGroupHeader / renderItem)
        dense: prefs.density === "compact",
        // the virtualization hold: while a surface animates, group boxes must not
        // skip their content (see the hold block above the early return)
        virtHold: virtHold
      };

      // ---- keyboard cursor plumbing -------------------------------------------
      // Rows are collected from the DOM in document order, so the cursor sequence is
      // exactly what the reader sees — one rule for the outline, the questions-only
      // list, the in-session results and the cross-session results alike.
      var navRows = function () {
        var el = listRef.current;
        if (!el || typeof el.querySelectorAll !== "function") return [];
        var found = el.querySelectorAll("[data-nav-row]");
        return Array.prototype.slice.call(found);
      };
      var markNav = function (el, on) {
        if (!el) return;
        if (el.classList && typeof el.classList.toggle === "function") {
          el.classList.toggle("dqt-nav", on);
          return;
        }
        var cls = String(el.className || "").split(/\s+/).filter(function (c) { return c && c !== "dqt-nav"; });
        if (on) cls.push("dqt-nav");
        el.className = cls.join(" ");
      };
      var rowText = function (el) {
        if (!el) return "";
        var text = String(el.textContent || "").replace(/\s+/g, " ").trim();
        return text.length > 60 ? text.slice(0, 60) + "…" : text;
      };
      var scrollRowIntoView = function (el, row) {
        if (!el || !row || typeof row.getBoundingClientRect !== "function") return;
        var box = el.getBoundingClientRect();
        var rr = row.getBoundingClientRect();
        if (!box || !rr || typeof box.top !== "number") return;
        // getBoundingClientRect reports VISUAL pixels while scrollTop is layout: the
        // panel's zoom factor divides the delta (same reasoning as zLen).
        var factor = zoom > 0 ? zoom : 1;
        if (rr.top < box.top + 2) el.scrollTop -= (box.top + 2 - rr.top) / factor;
        else if (rr.bottom > box.bottom - 2) el.scrollTop += (rr.bottom - box.bottom + 2) / factor;
      };
      // which row is the reader looking at? (used when the cursor engages, so ↓
      // continues from the current position instead of restarting at the top)
      var nearestRowIndex = function (rows) {
        var el = listRef.current;
        if (!el || rows.length === 0) return 0;
        var box = el.getBoundingClientRect();
        var mid = box && typeof box.top === "number" ? (box.top + box.bottom) / 2 : 0;
        var best = 0;
        var bestGap = Infinity;
        for (var i = 0; i < rows.length; i++) {
          var rr = rows[i].getBoundingClientRect ? rows[i].getBoundingClientRect() : null;
          if (!rr || typeof rr.top !== "number") continue;
          var gap = Math.abs((rr.top + rr.bottom) / 2 - mid);
          if (gap < bestGap) { bestGap = gap; best = i; }
        }
        return best;
      };
      var moveNav = function (delta) {
        var rows = navRows();
        if (rows.length === 0) return;
        var next;
        if (navIdx < 0) next = nearestRowIndex(rows);
        else next = navIdx + delta;
        if (next < 0) next = 0;
        if (next > rows.length - 1) next = rows.length - 1;
        setNavIdx(next);
        setLiveText(rowText(rows[next]));
      };
      var jumpNav = function () {
        var rows = navRows();
        if (rows.length === 0) return;
        var idx = navIdx < 0 ? nearestRowIndex(rows) : navIdx;
        if (idx < 0 || idx >= rows.length) return;
        var row = rows[idx];
        setNavIdx(idx);
        setLiveText(rowText(row));
        if (row && typeof row.click === "function") row.click();
      };
      // Consume a key without assuming the event object is a full DOM event (the host
      // and test harnesses can synthesize partial ones).
      var swallow = function (e) {
        if (!e) return;
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (typeof e.stopPropagation === "function") e.stopPropagation();
      };
      var onPanelKeyDown = function (e) {
        var target = e.target;
        var tag = target && target.tagName ? String(target.tagName).toUpperCase() : "";
        // the search box owns its own keys (it stops propagation for the ones it uses)
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (target && target.isContentEditable)) return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        // a key on the panel is a reader gesture: the auto-loader may act on it
        autoGestureRef.current = Date.now();
        var key = e.key;
        if (key === "ArrowDown" || key === "ArrowUp") {
          swallow(e);
          moveNav(key === "ArrowDown" ? 1 : -1);
          return;
        }
        if (key === "Home" || key === "End") {
          var rows = navRows();
          if (rows.length === 0) return;
          swallow(e);
          var idx = key === "Home" ? 0 : rows.length - 1;
          setNavIdx(idx);
          setLiveText(rowText(rows[idx]));
          return;
        }
        if (key === "Enter") {
          swallow(e);
          jumpNav();
          return;
        }
        if (key === "Escape") {
          if (sheetOpen) { swallow(e); closeSheet(); return; }
          if (!open) return;
          swallow(e);
          setNavIdx(-1);
          // Esc is a way of LEAVING the docked panel, so it records the same thing the ✕ does.
          // Without this the memory kept whatever the last ✕ close had stored, and reopening
          // would offer to go back to a row the reader had left two closes ago.
          noteClosed("dock");
          setOpen(false);
        }
      };
      // keep the painted cursor on the row the index points at, and keep that row in
      // view. Runs whenever the row set itself changes (page-in, new results, a mode
      // switch) so the cursor never survives onto a different row. (The effect itself
      // lives above the early return, with the other hooks.)

      // Transient banner pinned to the bottom of the panel (the panel is
      // position:fixed, so this anchors to the list's lower edge without joining
      // the list's scroll flow). pointerEvents:none keeps it from eating clicks.
      var toastEl = toast ? react_jsx_runtime.jsx("div", {
        className: "dqt-toast" + (toast.closing ? " dqt-toast-closing" : ""),
        style: {
          position: "absolute",
          left: 8,
          right: 8,
          bottom: 8,
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
          zIndex: 3
        },
        children: react_jsx_runtime.jsx("span", {
          style: {
            maxWidth: "100%",
            padding: "3px 10px",
            borderRadius: 999,
            cornerShape: "round",
            fontSize: 11,
            color: C.text,
            background: C.panelBg,
            border: "1px solid " + C.panelBorder,
            boxShadow: "0 2px 10px rgba(0,0,0,0.22)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis"
          },
          children: toast.text
        })
      }) : null;
      // panel: opening slides in with a slow fade; closing slides quickly to
      // the dock edge, clipped by the sidebar line (looks covered, not
      // dissolving) and only fades at the very end. No box-shadow: a shadow
      // would get cut in half by the clip-path, so the panel is flat.
      // A scale change moves the box's LOCAL lengths (they are divided by the factor)
      // while `zoom` itself does not animate: leaving `left` in the transition on that
      // one render would let the panel slide across the screen. It lands on exactly the
      // same visual spot either way, so that render simply skips the transition.
      // The tuck is a departure even though `open` is still true, so it has to move
      // at the CLOSING speed: with the opening 0.6s curve the panel was still
      // travelling when the curtain took over, which looked like it flashed away.
      var panelAway = !open || panelAside === "tuck";
      var slide = panelAway ? "0.28s " + EASE : "0.6s " + EASE;
      // The slide is a TRANSFORM, not `left`. Animating `left` re-lays out the whole panel —
      // header, toolbar and every rendered outline row — on every frame of the animation, and
      // once a long session has loaded thousands of rows that layout can no longer keep up
      // with the (compositable) `clip-path` wipe next to it: the wipe ran on while the slide
      // stalled, which is the "a line sweeps across and the panel never really slides" the
      // reader reported. A transform is handed to the compositor, so the animation no longer
      // depends on how big the list is.
      var panelTransition = (zoomJustChanged ? "" : "transform " + slide + ", ")
        + "clip-path " + slide + ", box-shadow " + slide + ", opacity "
        // the fade is short on both legs: the tuck line and the emerge line read
        // as the SAME hard line — a slow fade-in made the panel hover out of thin
        // air instead of appearing from behind that line (0.45s was the softer
        // entrance, and the one thing still different between the two directions)
        + (panelAway ? "0.14s ease 0.26s" : "0.16s ease");

      // clip the panel at the dock edge while collapsed, so sliding away looks
      // like being covered by the sidebar (the sidebar stays untouched):
      //  left dock  -> clipped from the left up to the sidebar line
      //  right dock -> clipped from the right at the screen/sidebar line
      // LEFT dock keeps its original clip (collapse left). RIGHT dock clips the
      // LEFT side so the panel closes toward its right (dock) edge in place.
      //
      // The inset is the distance the box actually TRAVELS, not the panel's width. The
      // visible edge of the panel is the clip edge, and that edge is `box.left + inset`
      // (left dock) / `box.right - inset` (right dock) while the box slides; matching the
      // inset to the travel makes the two move at the same rate, so the edge stays pinned
      // on the panel's OWN open edge line the whole way out. With a fixed `panelW + 8`
      // against a `panelW + 16` travel the edge drifted 8px past that line, which the
      // reader saw as the panel tucking in slightly left of where it comes back out.
      var travelPx = Math.abs(openOffset - parkedOffset);
      // The wipe inset is the TRAVEL distance (see below): its edge must sit exactly
      // on the panel's open line through the whole slide. It stays a zero inset while
      // open — the outer shadow does NOT ride this clip (a negative bleed here made
      // the wipe edge drift 24px through the slide); the shadow lives on the panel's
      // twin element instead.
      var panelClip = "inset(0 0 0 0px)";
      // ONE line, and that is a geometric necessity rather than a taste: the visible
      // edge of a clipped box can never be left of the box's own left edge, so the
      // only way the tuck line and the open line can both sit somewhere is for the
      // wipe to equal the travel. Any other value makes the edge sweep between two
      // lines through the animation (pull it 8px back and the panel visibly slides
      // 8px further left as it vanishes, then reappears from the open line instead).
      //
      // It can never be SHORTER than the box it hides either: `clampLeft` pulls the
      // open position inwards when the window is narrow relative to the panel, which
      // shortened the travel below the panel width and left a strip of the parked
      // panel standing on the workspace (measured at 284px on a 13" screen). (The
      // right dock needs no guard — its travel is one panel width by construction.)
      // The halo twin reads the same number, so the two are clipped by one wipe.
      var clipWipe = Math.max(travelPx, geoW + 2);
      if (!geoOpen) {
        if (dockRight) {
          // mirror of LEFT: clip the RIGHT side (panel flies right, shrinking from its right)
          panelClip = "inset(0 " + zLen(travelPx) + " 0 0)";
        } else {
          panelClip = "inset(0 0 0 " + zLen(clipWipe) + ")";
        }
      }
      // faded out entirely while another center-column view is active
      // Idle transparency used to be 0.45, which stacked with the outline's own
      // inactive-group dimming (0.6) into a wall of grey that left the panel barely
      // readable whenever the pointer was elsewhere. Readability now comes from
      // CONTRAST on the group being read (tinted row + accent bar, see
      // renderGroups) instead of from fading everything else away.
      //
      // NOTE the open/close legs do NOT fade: visibility past the tuck line is the
      // clip's call alone ("once it crosses the line it is gone"), and an opacity
      // ramp over the slide only made the two directions read different lines.
      // While parked the wipe covers the box entirely, so the resting opacity can
      // simply stay up.
      // Resting opacity used to be 0.72 so the panel stepped out of the way. The
      // surface is genuinely translucent now (74 % + blur), and dimming on top of
      // that would leave the labels at ~53 % — text has to stay crisp, so the
      // "inactive" hint is a much smaller step.
      var panelOpacity = chatViewActive ? (hovered ? 1 : 0.92) : 0;

      // ---- toolbar buttons -----------------------------------------------------
      // ONE instance of each, placed either in the docked header row or in the
      // curtain's own chrome. On the curtain they are larger (that surface has the
      // room), and the dock / curtain / collapse controls are not built at all —
      // they mean nothing on a panel that already spans the conversation.
      var tbSize = sheetOpen ? 32 : 24;
      var tbIcon = sheetOpen ? 18 : 14;
      var tbIconLg = sheetOpen ? 20 : 15;
      var toolBtn = function (tool, className, onClick, title, active, disabled, svg, extra) {
        var props = {
          className: className,
          onClick: onClick,
          title: title,
          "data-tool": tool,
          style: {
            width: tbSize,
            height: tbSize,
            padding: 0,
            border: "none",
            borderRadius: "50%",
            cornerShape: "round",
            flex: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: disabled ? "default" : "pointer",
            opacity: disabled ? 0.45 : 1,
            // open (or still animating shut) uses the SAME tint as every other
            // "on" control, so the toolbar reads consistently in both layouts
            background: active ? C.chip : "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))",
            color: active ? C.accent : C.muted,
            transition: "background 0.15s ease, color 0.15s ease, opacity 0.2s ease"
          },
          onMouseEnter: function (e) {
            if (disabled) return;
            e.currentTarget.style.background = "var(--dsw-alias-interactive-bg-active, rgba(79,140,255,0.24))";
            e.currentTarget.style.color = C.accent;
          },
          onMouseLeave: function (e) {
            e.currentTarget.style.background = active ? C.chip : "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))";
            e.currentTarget.style.color = active ? C.accent : C.muted;
          },
          children: svg
        };
        // always present (false, not undefined): the toolbar reads it to decide the
        // resting cursor/opacity, and the tests assert the false case explicitly
        props.disabled = !!disabled;
        if (extra) {
          for (var k in extra) {
            if (Object.prototype.hasOwnProperty.call(extra, k)) props[k] = extra[k];
          }
        }
        return react_jsx_runtime.jsx("button", props);
      };
      // This plugin's own settings: the Host's own Plugins-entry pinwheel —
      // copied path for path from dsh-fonttune's settings button (its 16-unit
      // box, 1.8 stroke, currentColor) — and the SAME jump it performs: open the
      // host's settings on THIS plugin's page (see openSettingsScreen).
      var settingsBtnEl = toolBtn("settings", "dqt-settings-btn",
        function () {
          openSettingsScreen("panel head", function (tag, detail) {
            try {
              if (typeof console !== "undefined" && typeof console.warn === "function") {
                console.warn("[dsh-quick-toc] could not open the plugin settings (" + tag + ": " + detail + ")");
              }
            } catch (e) { /* a host without a console still gets the banner below */ }
            showBanner(T("settings.missing"));
          });
        },
        T("settings.open"), false, false,
        react_jsx_runtime.jsx("svg", {
          width: tbIconLg,
          height: tbIconLg,
          viewBox: "0 0 16 16",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.8,
          style: { display: "block" },
          children: [
            react_jsx_runtime.jsx("path", { d: "M7.84457 5.06199C11.6605 4.93876 14.7962 6.14848 14.8484 7.76397C14.8875 8.97461 13.1838 10.0696 10.7215 10.5942" }),
            react_jsx_runtime.jsx("path", { d: "M5.12742 8.07731C5.00419 4.26138 6.21391 1.12568 7.8294 1.07351C9.04004 1.03441 10.135 2.73808 10.6596 5.20037" }),
            react_jsx_runtime.jsx("path", { d: "M8.02457 10.6802C4.20865 10.8034 1.07294 9.5937 1.02077 7.97821C0.981678 6.76758 2.68535 5.67262 5.14763 5.14798" }),
            react_jsx_runtime.jsx("path", { d: "M10.7476 7.89535C10.8708 11.7113 9.66109 14.847 8.0456 14.8991C6.83496 14.9382 5.74 13.2346 5.21536 10.7723" })
          ]
        })
      );
      // questions-only lives in the SEARCH ROW now (its 提问 filter pill): the
      // toolbar lost the standalone toggle when the search grew the same job.
      // magnifier (SVG, matches the other buttons' style)
      var searchBtnEl = toolBtn("search", "dqt-search-btn",
        function () { searchOpen ? closeSearch() : openSearch(); },
        T("search.open"), searchOpen, false,
        react_jsx_runtime.jsx("svg", {
          width: tbIconLg,
          height: tbIconLg,
          viewBox: "0 0 24 24",
          // overflow visible: the stroke may extend past the
          // viewBox without being clipped at the svg boundary
          style: { display: "block", overflow: "visible" },
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 3.6,
          strokeLinecap: "round",
          children: [
            // centred by geometry (bbox 3.5..20.5, centre 12,12) rather than by a nudge:
            // a fractional translate leaves the glyph a half pixel off in a round button
            react_jsx_runtime.jsx("circle", { cx: 10.5, cy: 10.5, r: 7 }),
            react_jsx_runtime.jsx("line", { x1: 20.5, y1: 20.5, x2: 15.5, y2: 15.5 })
          ]
        })
      );
      // the curtain's way out: the SAME thick SVG cross as the docked header's
      // collapse button, scaled with the rest of the curtain's buttons
      var sheetCloseBtnEl = toolBtn("close", "dqt-sheet-close-btn", closeSheet, T("sheet.close"), false, false,
        react_jsx_runtime.jsx("svg", {
          width: tbIconLg,
          height: tbIconLg,
          viewBox: "0 0 24 24",
          style: { display: "block", overflow: "visible" },
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 3.4,
          strokeLinecap: "round",
          children: [
            // cross lines span 5..19, intersection (12,12) centered — no nudge: a translate
            // here is what left the reader's ✕ visibly right of the round button's centre
            react_jsx_runtime.jsx("line", { x1: 5, y1: 5, x2: 19, y2: 19 }),
            react_jsx_runtime.jsx("line", { x1: 19, y1: 5, x2: 5, y2: 19 })
          ]
        })
      );
      // (the heading-level picker popup went with the toolbar's level button: the
      // levels are a setting now, and the settings button lands on that row)
      // dock toggle: the triangle tips toward the side it will move TO. Drawn as a path rather
      // than the ◀/▶ character — a font's triangles have sharp corners and a weight that
      // differs per platform, while this one carries the same little rounding as the two
      // handles' tips and follows the button's own colour (currentColor, so the hover tint
      // still applies).
      var dockTriEl = react_jsx_runtime.jsx("svg", {
        width: 14,
        height: 15,
        viewBox: "0 0 14 15",
        style: { display: "block" },
        children: react_jsx_runtime.jsx("path", {
          d: roundedTrianglePath(dockRight
            ? [{ x: 11.6, y: 1.8 }, { x: 2.4, y: 7.5 }, { x: 11.6, y: 13.2 }]
            : [{ x: 2.4, y: 1.8 }, { x: 11.6, y: 7.5 }, { x: 2.4, y: 13.2 }], 1.8),
          fill: "currentColor"
        })
      });
      // the x nudge is optical: a triangle's mass sits toward its base, so the tip-side shift
      // is what makes it read centred (the old character needed the same, plus a y nudge for
      // its line box, which a path does not have)
      var dockBtnEl = iconBtn(toggleDock, dockRight ? T("handle.dockLeft") : T("handle.dockRight"), dockTriEl, 12, dockRight ? { x: -1, y: 0 } : { x: 1, y: 0 });
      // B: the bookmark button. Always present, between the two left-hand controls,
      // and it is the way in and out of the bookmark view — a control that appeared
      // and vanished with the count left the reader looking for it.
      //
      // The star is the whole face: no number inside it (there is no room in a
      // twenty-pixel star, and a squeezed digit is worse than none). The count lives
      // in the tooltip a moment later, where it has a line of its own.
      var markCount = marks.length > 99 ? "99+" : String(marks.length);
      // the star, drawn once: the docked header's 15px face and the curtain's larger
      // one are the same glyph at two sizes
      var starIcon = function (size) {
        return react_jsx_runtime.jsx("svg", {
          width: size, height: size, viewBox: "0 0 24 24",
          style: { display: "block" },
          children: react_jsx_runtime.jsx("path", {
            // rounded joins (a stroke in the same colour as the fill) soften the
            // five points; without it the star reads as a spiky asterisk at this size
            d: "M12 3.1l2.72 5.52 6.09.89-4.4 4.29 1.04 6.06L12 16.9l-5.45 2.86 1.04-6.06-4.4-4.29 6.09-.89z",
            fill: "currentColor",
            stroke: "currentColor",
            strokeWidth: 2.4,
            strokeLinejoin: "round"
          })
        });
      };
      var marksTip = onlyMarks
        ? Tp("marks.tip.all", { n: markCount })
        : Tp("marks.tip.only", { n: markCount });
      var marksBtnEl = react_jsx_runtime.jsx("button", {
        onClick: toggleOnlyMarks,
        title: marksTip,
        "aria-label": marksTip,
        "data-dqt-marks": onlyMarks ? "only" : "all",
        style: {
          width: 24,
          height: 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          cornerShape: "round",
          background: onlyMarks ? C.chip : "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))",
          border: "none",
          color: C.muted,
          cursor: "pointer",
          flex: "none",
          padding: 0,
          transition: "background 0.18s ease, color 0.18s ease"
        },
        children: starIcon(15)
      }, "marks-btn");
      // the curtain's way into the bookmarks: the docked header's star, at the
      // curtain's own scale (toolBtn), sliding the drawer in from the right exactly
      // like the magnifier does. It sits in the LEFT pair, right of the settings
      // button (the docked header's arrangement), not next to the search
      var sheetMarksBtnEl = toolBtn("marks", "dqt-sheet-marks-btn", toggleMarksCol,
        Tp("marks.tip.col", { n: markCount }), marksCol, false, starIcon(tbIconLg));
      // the curtain keeps its own entry point: the water-drop handle on the top
      // edge (sheet.openHandle). The toolbar's curtain button is gone — the header
      // is four controls now.
      // collapse (docked panel only): thick SVG cross, nudged slightly down
      var headerCloseBtnEl = react_jsx_runtime.jsx("button", {
        onClick: function () { noteClosed("dock"); setOpen(false); },
        title: T("handle.collapse"),
        style: {
          width: 24,
          height: 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          cornerShape: "round",
          background: "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))",
          border: "none",
          color: C.muted,
          cursor: "pointer"
        },
        onMouseEnter: function (e) {
          // C.chip / C.accent, not the host's brand variables: this button used to stay
          // blue whatever theme colour the reader picked
          e.currentTarget.style.background = C.chip;
          e.currentTarget.style.color = C.accent;
        },
        onMouseLeave: function (e) {
          e.currentTarget.style.background = "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))";
          e.currentTarget.style.color = C.muted;
        },
        children: react_jsx_runtime.jsx("svg", {
          width: 15,
          height: 15,
          viewBox: "0 0 24 24",
          style: { display: "block", overflow: "visible" },
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 3.4,
          strokeLinecap: "round",
          children: [
            // cross lines span 5..19, intersection (12,12) centered (no nudge here either)
            react_jsx_runtime.jsx("line", { x1: 5, y1: 5, x2: 19, y2: 19 }),
            react_jsx_runtime.jsx("line", { x1: 19, y1: 5, x2: 5, y2: 19 })
          ]
        })
      });

      // ---- docked header: grip bar on top + the header row (whole block draggable)
      var dockHeaderEl = react_jsx_runtime.jsx("div", {
        style: {
          flex: "none",
          cursor: "grab",
          userSelect: "none"
        },
        title: T("handle.dragY"),
        onPointerDown: onHandleDown,
        onMouseEnter: function () { handleBright(true); },
        onMouseLeave: function () { handleBright(false); },
        children: [
          react_jsx_runtime.jsx("div", {
            ref: handleRef,
            style: {
              width: 56,
              maxWidth: "calc(100% - 12px)",
              height: 5,
              borderRadius: 999,
              cornerShape: "round",
              background: "var(--dsw-alias-border-l2, rgba(128,128,128,0.55))",
              // no slack left in the header -> the grab hint fades away
              opacity: crowded ? 0 : 0.35,
              transition: "opacity 0.2s ease",
              margin: "5px auto 2px"
            }
          }),
          react_jsx_runtime.jsx("div", {
            ref: headerRef,
            className: "dqt-header",
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "1px 10px 5px",
              borderBottom: "1px solid " + C.panelBorder,
              fontSize: 13,
              fontWeight: 600,
              gap: 6,
              // the controls keep their size and stay on ONE line; when the row
              // runs out of room it scrolls sideways (wheel) instead of wrapping or
              // overlapping, and the flexible spacer below collapses first
              flexWrap: "nowrap",
              overflowX: "auto",
              overflowY: "hidden",
              scrollbarWidth: "none"
            },
            children: [
              // LEFT pair: this plugin's settings jump and the dock toggle take
              // the left end (search + collapse sit at the other end). Four
              // controls on this bar now: the questions-only toggle moved into
              // the search row's scope and the curtain button left to the top
              // handle.
              react_jsx_runtime.jsx("div", {
                style: { display: "flex", alignItems: "center", gap: 6, flex: "none" },
                children: [settingsBtnEl, marksBtnEl, dockBtnEl]
              }),
              // spacer: nothing here, it just pins the two pairs to the two ends —
              // and it is the first thing to give way when the panel narrows
              react_jsx_runtime.jsx("div", { style: { flex: "1 1 auto", minWidth: 0 } }),
              // RIGHT pair: search + collapse
              react_jsx_runtime.jsx("div", {
                style: { display: "flex", alignItems: "center", gap: 6, flex: "none" },
                children: [searchBtnEl, headerCloseBtnEl]
              })
            ]
          })
        ]
      });

      // ---- curtain chrome: the controls that still apply here (the level filter,
      // search) plus the way out. There is no title — the surface is
      // self-evident — and no hint text: ✕ and Esc are the obvious exits. The dock /
      // curtain / collapse buttons are absent on purpose: there is no docked panel to
      // move and no second curtain to open. The questions-only toggle lives in the
      // search row's 提问 filter now.
      var sheetChromeEl = react_jsx_runtime.jsx("div", {
        className: "dqt-sheet-chrome",
        title: T("sheet.noDrag"),
        style: {
          flex: "none",
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "7px 12px",
          borderBottom: "1px solid " + C.panelBorder
        },
        children: [
          react_jsx_runtime.jsx("div", {
            style: { position: "relative", display: "flex", alignItems: "center", gap: 8, flex: "none" },
            // settings first, then the bookmarks: the LEFT pair is "what the outline
            // holds", the right pair is "how you look through it" (search) and the way
            // out — the same split the docked header uses
            children: [settingsBtnEl, sheetMarksBtnEl]
          }),
          react_jsx_runtime.jsx("div", { style: { flex: "1 1 auto", minWidth: 0 } }),
          searchBtnEl,
          sheetCloseBtnEl
        ]
      });

      // ---- search row: the input plus the scope pill, the fuzzy switch and the
      // match counter. In the docked layout it is a row under the header; on the
      // curtain it is the head of the search column on the right.
      // recent searches, offered back while the box is empty: one tap fills the
      // box (and restores the scope it was searched in); Enter still jumps.
      // mousedown is swallowed so the input keeps its focus.
      var searchHistStripEl = (searchOpen && query.trim() === "" && searchHist.length > 0) ? react_jsx_runtime.jsx("div", {
        "data-dqt-hist": "1",
        style: {
          display: "flex",
          alignItems: "center",
          gap: 6,
          // even vertical breathing room on both sides: the text used to hug the
          // search row above it, and the divider below the strip is the search
          // block's closing line (NOT a line between the row and its own strip)
          padding: sheetOpen ? "7px 10px 10px" : "6px 8px 8px",
          borderBottom: "1px solid " + C.panelBorder,
          minWidth: 0
        },
        children: [
          react_jsx_runtime.jsx("span", {
            style: { flex: "none", fontSize: 11, color: C.muted },
            children: T("search.history")
          }, "hh-label"),
          react_jsx_runtime.jsx("div", {
            style: { flex: "1 1 auto", minWidth: 0, display: "flex", flexWrap: "wrap", gap: 4 },
            children: searchHist.map(function (entry, hi) {
              return react_jsx_runtime.jsx("button", {
                type: "button",
                "data-dqt-hist-item": hi,
                title: entry.q,
                onMouseDown: function (e) { e.preventDefault(); },
                onClick: function () {
                  if (entry.scope !== searchScope) { setPrevScope(searchScope); setSearchScope(entry.scope); }
                  onQueryChange(entry.q);
                },
                style: {
                  flex: "none",
                  maxWidth: 140,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  fontSize: 11,
                  padding: "2px 8px",
                  borderRadius: 999,
                  cornerShape: "round",
                  background: "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14))",
                  color: C.text,
                  border: "none",
                  cursor: "pointer"
                },
                children: entry.q
              }, "hh-" + hi);
            })
          }, "hh-chips"),
          react_jsx_runtime.jsx("button", {
            type: "button",
            "data-dqt-hist-clear": "1",
            title: T("search.history.clear"),
            onMouseDown: function (e) { e.preventDefault(); },
            onClick: function () { setSearchHist(searchHistClear()); },
            style: {
              flex: "none",
              fontSize: 11,
              padding: "2px 4px",
              background: "transparent",
              color: C.muted,
              border: "none",
              cursor: "pointer"
            },
            children: T("search.history.clear")
          }, "hh-clear")
        ]
      }) : null;
      var searchRowEl = (searchOpen || searchAnim === "out") ? react_jsx_runtime.jsx("div", {
        style: {
          display: "grid",
          gridTemplateRows: (searchAnim === "enter" || searchAnim === "out") ? "0fr" : "1fr",
          transition: "grid-template-rows 0.2s " + EASE,
          flex: "none"
        },
        children: react_jsx_runtime.jsx("div", {
          style: { overflow: "hidden", minHeight: 0 },
          children: [react_jsx_runtime.jsx("div", {
            style: {
              display: "flex",
              alignItems: "center",
              gap: sheetOpen ? 6 : 4,
              padding: sheetOpen ? "4px 10px 8px" : "2px 8px 4px",
              // the closing line belongs to the strip when the history strip is
              // out: no divider between the search row and its own strip
              borderBottom: searchHistStripEl ? "none" : ("1px solid " + C.panelBorder),
              opacity: (searchAnim === "enter" || searchAnim === "out") ? 0 : 1,
              transform: (searchAnim === "enter" || searchAnim === "out") ? "translateY(-6px)" : "none",
              transition: "opacity 0.2s ease, transform 0.2s ease"
            },
            children: [
              // input with a custom animated placeholder: the box stays static,
              // only the placeholder text fades when the scope switches
              react_jsx_runtime.jsx("div", {
                className: "dqt-search-pill",
                style: {
                  position: "relative",
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  background: "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14))",
                  borderRadius: 999,
                  cornerShape: "round",
                  padding: sheetOpen ? "8px 14px" : "6px 12px"
                },
                children: [
                  react_jsx_runtime.jsx("input", {
                    ref: searchRef,
                    value: query,
                    onChange: function (e) { onQueryChange(e.target.value); },
                    onKeyDown: function (e) {
                      // ↑/↓ step the in-session matches, exactly like Enter does
                      // (arrows only mean something while a query is typed)
                      if (e.key === "ArrowDown") { goToMatch(matchIdx + 1); swallow(e); return; }
                      if (e.key === "ArrowUp") { goToMatch(matchIdx - 1); swallow(e); return; }
                      // Enter = the reader committed this search: it joins the
                      // recent-search history even when nothing matched
                      if (e.key === "Enter") {
                        if (query.trim() !== "") commitSearchHist(query.trim(), searchScope);
                        goToMatch(matchIdx + 1); swallow(e); return;
                      }
                      if (e.key === "Escape") { closeSearch(); swallow(e); }
                    },
                    style: {
                      flex: 1,
                      minWidth: 0,
                      width: "100%",
                      background: "transparent",
                      border: "none",
                      outline: "none",
                      fontSize: sheetOpen ? 16 : 13,
                      color: C.text,
                      padding: 0
                    }
                  }),
                  (!query) ? react_jsx_runtime.jsx("span", {
                    style: {
                      position: "absolute",
                      left: sheetOpen ? 14 : 12,
                      pointerEvents: "none",
                      fontSize: sheetOpen ? 16 : 13,
                      color: "var(--dsw-alias-label-tertiary, rgba(128,128,128,0.7))"
                    },
                    children: [
                      T("search.word"),
                      react_jsx_runtime.jsx("span", {
                        style: { position: "relative", display: "inline-block" },
                        children: [
                          react_jsx_runtime.jsx("span", {
                            key: searchScope,
                            style: { display: "inline-block", animation: "dqt-fade-in 0.25s linear" },
                            children: scopeLabel(searchScope)
                          }),
                          (prevScope && prevScope !== searchScope) ? react_jsx_runtime.jsx("span", {
                            key: "old-" + prevScope,
                            style: { position: "absolute", left: 0, top: 0, opacity: 0, animation: "dqt-fade-out 0.25s linear forwards" },
                            children: scopeLabel(prevScope)
                          }) : null
                        ]
                      }),
                      T("search.tail")
                    ]
                  }) : null
                ]
              }),
              (searching || (searchScope === "cross" && cross.phase === "loading")) ? react_jsx_runtime.jsx("span", {
                style: { width: 13, height: 13, flex: "none", display: "flex", alignItems: "center", justifyContent: "center" },
                children: react_jsx_runtime.jsx("svg", {
                  width: 12,
                  height: 12,
                  viewBox: "0 0 24 24",
                  style: { display: "block", animation: "dqt-spin 0.8s linear infinite" },
                  children: react_jsx_runtime.jsx("circle", {
                    cx: 12, cy: 12, r: 9,
                    fill: "none",
                    stroke: C.muted,
                    strokeWidth: 3,
                    strokeDasharray: "42 22",
                    strokeLinecap: "round"
                  })
                })
              }) : react_jsx_runtime.jsx("span", {
                style: { fontSize: 11, color: C.muted, flex: "none", minWidth: 30, textAlign: "center" },
                children: searchScope === "cross"
                  ? (cross.phase === "done" && cross.rows.length > 0 ? String(cross.rows.length) + (cross.more ? "+" : "") : "")
                  : (matches.length > 0 ? ((matchIdx % matches.length) + 1) + "/" + matches.length : "")
              }),
              // scope toggle: 标题 -> 全文 -> 会话 (ONE round pill cycling the three
              // scopes; background fades, label text cross-fades old->new, so a third
              // scope costs no extra button)
              react_jsx_runtime.jsx("button", {
                onClick: toggleScope,
                "data-scope": searchScope,
                title: searchScope === "title" ? T("search.scope.tipTitle")
                  : (searchScope === "prompts" ? T("search.scope.tipPrompts")
                    : (searchScope === "full" ? T("search.scope.tipFull") : T("search.scope.tipCross"))),
                style: {
                  flex: "none",
                  width: sheetOpen ? 40 : 34,
                  height: sheetOpen ? 40 : 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "50%",
                  cornerShape: "round",
                  fontSize: sheetOpen ? 13 : 11,
                  color: searchScope !== "title" ? C.accent : C.muted,
                  background: searchScope !== "title" ? C.chip : "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14))",
                  border: "none",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "background 0.25s ease"
                },
                children: react_jsx_runtime.jsx("span", {
                  style: { position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center" },
                  children: [
                    react_jsx_runtime.jsx("span", {
                      key: searchScope,
                      style: { animation: "dqt-fade-in 0.25s linear", display: "block" },
                      children: scopeLabel(searchScope)
                    }),
                    (prevScope && prevScope !== searchScope) ? react_jsx_runtime.jsx("span", {
                      key: "old-" + prevScope,
                      style: { position: "absolute", opacity: 0, animation: "dqt-fade-out 0.25s linear forwards", display: "block" },
                      children: scopeLabel(prevScope)
                    }) : null
                  ]
                })
              }),
              // fuzzy switch: an independent toggle beside the scope pill (its label
              // is the same either way, so only the colour carries the state). It means
              // nothing in cross-session scope — the HOST searches literal phrases —
              // so there it is disabled and its tip says exactly that.
              react_jsx_runtime.jsx("button", {
                onClick: toggleFuzzy,
                disabled: searchScope === "cross",
                title: searchScope === "cross" ? T("search.cross.note") : (fuzzy ? T("search.fuzzy.tipOn") : T("search.fuzzy.tipOff")),
                "data-fuzzy": fuzzy ? "on" : "off",
                style: {
                  flex: "none",
                  width: sheetOpen ? 40 : 34,
                  height: sheetOpen ? 40 : 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "50%",
                  cornerShape: "round",
                  fontSize: sheetOpen ? 13 : 11,
                  color: fuzzy ? C.accent : C.muted,
                  background: fuzzy ? C.chip : "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14))",
                  border: "none",
                  cursor: searchScope === "cross" ? "default" : "pointer",
                  opacity: searchScope === "cross" ? 0.45 : 1,
                  whiteSpace: "nowrap",
                  transition: "background 0.25s ease, color 0.25s ease, opacity 0.25s ease"
                },
                children: T("search.fuzzy")
              })
            ]
          }), searchHistStripEl]
        })
      }) : null;

      // ---- list content: the outline, or the search results ---------------------
      // Built once and placed either inside the single docked list, or split across
      // the curtain's two columns (outline left, results right).
      var resultsEl = query.trim()
        ? (searchScope === "cross"
          ? react_jsx_runtime.jsx("div", {
            key: "cross",
            children: renderCrossResults(cross, query.trim(), C, crossTitle, openCrossHit)
          })
          : react_jsx_runtime.jsx("div", {
            key: "results",
            children: renderResults(resultRows, query.trim(), C, goToRow, activeResultRow, renderExtra)
          }))
        : null;
      // older history is one upward scroll away — say so until the reader actually
      // scrolls up (then the hint has done its job)
      var hintEl = hint ? react_jsx_runtime.jsx("div", {
        key: "hint",
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "10px 6px 4px",
          fontSize: 11,
          color: C.muted,
          opacity: 0.85,
          textAlign: "center"
        },
        children: hint === "oldest" ? T("search.hintOldest") : T("search.hintMore")
      }) : null;
      // B: "only bookmarks". The rows come from the stored entries rather than from
      // the outline tree — a bookmark may point at a turn that is not loaded right
      // now, and it still has to be listed (it is a place the reader saved).
      //
      // These are DELIBERATELY plain rows, not the outline's own row renderer. That
      // renderer registers data-jump-key / data-nav-row and wires the hover card,
      // the end control and the preview pinning; reusing it here put a second set of
      // rows into the DOM carrying the SAME keys as the live outline, which is a
      // collision waiting to happen for anything that queries rows by key (the jump
      // target lookup, the keyboard cursor, the follow). A saved place needs a label
      // and a click — nothing else.
      var markRowsEl = null;
      if ((onlyMarks || marksCol) && !resultsEl) {
        // `dense` is a local of the row renderers, not of this component: read the
        // preference here instead (referencing the other one threw and took the
        // whole panel down with it).
        var markDense = prefs.density === "compact";
        markRowsEl = marks.length ? react_jsx_runtime.jsx("div", {
          key: "marks",
          style: { padding: "2px 0 8px" },
          children: marks.map(function (e, i) {
            var lvl = Math.min(6, Math.max(1, e.level || 1));
            return react_jsx_runtime.jsx("div", {
              "data-dqt-markrow": "1",
              onClick: function () { jump(e.key, e.idx); },
              title: e.title || "",
              style: {
                display: "flex", alignItems: "center", gap: 6,
                padding: markDense ? "2px 8px 2px 7px" : "4px 8px 4px 7px",
                borderRadius: 6, cursor: "pointer",
                fontSize: 12.5, color: C.text,
                transition: "background-color 0.15s ease"
              },
              onMouseEnter: function (ev) { ev.currentTarget.style.backgroundColor = C.hover; },
              onMouseLeave: function (ev) { ev.currentTarget.style.backgroundColor = "transparent"; },
              children: [
                react_jsx_runtime.jsx("span", {
                  key: "f", style: { color: C.accent, display: "flex", flex: "none" },
                  children: react_jsx_runtime.jsx("svg", {
                    width: 7, height: 9, viewBox: "0 0 7 9", fill: "currentColor",
                    style: { display: "block" },
                    children: react_jsx_runtime.jsx("path", { d: "M0 0h5.6L4.1 2.2l1.5 2.2H1.1V9H0z" })
                  })
                }),
                react_jsx_runtime.jsx("span", {
                  key: "l", style: { flex: "none", fontSize: 10, color: C.muted, width: 16 },
                  children: "H" + lvl
                }),
                react_jsx_runtime.jsx("span", {
                  key: "t", style: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                  children: e.title || ""
                })
              ]
            }, "mark-row-" + i);
          })
        }) : react_jsx_runtime.jsx("div", {
          key: "marks-empty",
          style: {
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "30px 16px", color: C.muted, fontSize: 11.5, lineHeight: "17px",
            textAlign: "center"
          },
          children: T("marks.empty")
        });
      }
      var outlineEl = renderGroups(shownGroups, shownTrees, jump, C, Math.max(0, groups.length - visibleCount), activeGroup,
        questionsOnly ? Object.assign({}, renderExtra, { questionsOnly: true }) : renderExtra);
      // M: an empty outline used to be a blank box, which reads as "this is broken"
      // rather than "there is nothing here yet". One quiet line plus a faded glyph
      // says which it is. A turn with no headings still becomes a group, so this
      // only appears for a conversation that has nothing to outline AT ALL.
      var emptyEl = !resultsEl && shownGroups.length === 0 ? react_jsx_runtime.jsx("div", {
        key: "empty",
        style: {
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", gap: 8, padding: "34px 18px",
          color: C.muted, textAlign: "center"
        },
        children: [
          react_jsx_runtime.jsx("svg", {
            key: "e-ico", width: 26, height: 26, viewBox: "0 0 24 24", fill: "none",
            stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round",
            style: { opacity: 0.5, display: "block" },
            children: [
              react_jsx_runtime.jsx("line", { key: "a", x1: 4, y1: 6, x2: 20, y2: 6 }),
              react_jsx_runtime.jsx("line", { key: "b", x1: 4, y1: 12, x2: 15, y2: 12 }),
              react_jsx_runtime.jsx("line", { key: "c", x1: 4, y1: 18, x2: 11, y2: 18 })
            ]
          }),
          react_jsx_runtime.jsx("div", {
            key: "e-txt",
            style: { fontSize: 11.5, lineHeight: "17px", opacity: 0.85, maxWidth: 210 },
            children: T("outline.empty")
          })
        ]
      }) : null;
      // The curtain keeps the outline in the middle of the surface (its own column,
      // centred with room to spare at both sides) and pushes the search in from the
      // right; the docked panel keeps its original "results replace the list".
      // The bookmark view rides ON TOP of the outline instead of replacing it, and
      // the outline is only hidden (visibility, not display): it keeps its height,
      // so the scroller keeps its offset and closing the view lands the reader
      // exactly where they were. Replacing the content clamped the scroll to the top
      // the moment the shorter list rendered, and putting the offset back afterwards
      // was a race the browser usually won.
      var marksOverlayEl = null;
      if (onlyMarks && !resultsEl && !marksCol) {
        marksOverlayEl = react_jsx_runtime.jsx("div", {
          className: "dqt-marks-overlay",
          style: {
            position: "absolute",
            left: 0,
            // the overlay lives INSIDE the pane now, so its right edge must step over
            // the lane: the bookmarks stop where the outline's rows stop
            right: barLane + Math.round(4 * barScale),
            top: 0,
            bottom: 0,
            overflowY: "auto",
            overflowAnchor: "none",
            // the gap between those rows and the lane (BAR_TEXT_GAP), never the whole
            // lane width — the lane is a real flex column
            padding: sheetOpen ? ("0 " + BAR_TEXT_GAP + "px 8px 8px") : ("0 " + BAR_TEXT_GAP + "px 6px 6px"),
            direction: (sheetOpen || dockRight) ? "ltr" : "rtl"
          },
          children: react_jsx_runtime.jsx("div", { style: { direction: "ltr" }, children: markRowsEl })
        });
      }
      // across the curtain the results live in their own column, so the outline stays
      // where it is; only the docked panel swaps the list for the hits
      var listChildren = sheetOpen
        ? [outlineEl || emptyEl, hintEl]
        : (resultsEl ? [resultsEl, hintEl] : (outlineEl || emptyEl));
      var listEl = react_jsx_runtime.jsx("div", {
        ref: listRef,
        className: "dqt-list",
        // focusable so the arrow keys can drive the cursor; the panel root handles
        // the same keys, so either focus target works
        tabIndex: 0,
        role: "group",
        "aria-label": T("a11y.list"),
        style: {
          // hidden rather than unmounted while the bookmark view is up (see above):
          // it keeps its height and therefore its scroll offset. In the curtain the
          // bookmarks live in their own column, so the outline stays visible.
          visibility: onlyMarks && !resultsEl && !marksCol ? "hidden" : undefined,
          overflowY: "auto",
          // We are the only thing that holds the reader's place in this list (see the
          // paging block): the browser's own scroll anchoring would also adjust
          // `scrollTop` when a ghost turns into a real subtree, and two compensations for
          // one growth fight each other — the browser's is invisible to our measurement,
          // so our correction would then overshoot and the content would jump UP.
          overflowAnchor: "none",
          // NO top padding: a sticky child is confined to its containing
          // block, so a padded scroll container would hold the pinned group
          // header that many pixels below the toolbar (a visible gap). Spacing
          // between groups comes from the per-group divider instead.
          // the right padding is the indicator's lane (see barLane above): rows and the
        // current-group box stop short of it, in the outline and in the marks overlay
        // the lane is a real flex column now, so the list only needs the air between
        // its text and that column (BAR_TEXT_GAP), not the whole lane width
        padding: sheetOpen ? ("0 " + BAR_TEXT_GAP + "px 8px 8px") : ("0 " + BAR_TEXT_GAP + "px 6px 6px"),
          // the rows dissolve at BOTH edges instead of being cut by a hard line. The
          // top fade is safe now that the day strip lives outside the scroller: it
          // thins the rows approaching the strip, never the label itself.
          maskImage: "linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 22px), transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 22px), transparent 100%)",
          flex: "1 1 auto",
          minHeight: 0,
          // across the curtain the WIDTH and centring belong to the pane that holds
          // this list AND its lane (see bodyRowEl): the lane has to travel with the
          // outline, or it sits way off at the sheet's edge instead of beside the rows
          // the scrollbar follows the dock side in the narrow panel; across the
          // curtain it sits on the list's right edge
          direction: (sheetOpen || dockRight) ? "ltr" : "rtl"
        },
        onScroll: onListScroll,
        onWheel: onListWheel,
        // a press on a row (or on the list) is a reader gesture too: click-to-load an
        // unloaded row and drag-scrolling must both keep working
        onPointerDown: function () { autoGestureRef.current = Date.now(); },
        children: react_jsx_runtime.jsx("div", {
          // the two-phase cross-fade of the questions-only switch rides on this
          // wrapper (classes, never inline animation: React rewrites inline styles
          // every render and would restart or drop the animation)
          className: "dqt-list-body"
            + (listFade === "out" ? " dqt-mode-out" : (listFade === "in" ? " dqt-mode-in" : "")),
          style: { direction: "ltr" },
          children: listChildren
        })
      });
      // ---- curtain search column: pushed in from the right edge -----------------
      // The panel's own search box and its two buttons, then the hits below them.
      // The column's WIDTH is what makes room (see `sheetColW` above), an inner box keeps the
      // full width so the content never squashes while the column narrows, and the column is
      // always mounted while the curtain is up so both directions animate.
      var sheetSearchColEl = sheetOpen ? react_jsx_runtime.jsx("div", {
        ref: searchColRef,
        className: "dqt-sheet-search",
        "data-sheet-search": sheetColW > 0 ? "on" : undefined,
        "data-sheet-marks": marksCol ? "on" : undefined,
        style: {
          flex: "none",
          width: sheetColW,
          overflow: "hidden",
          minHeight: 0,
          borderLeft: sheetColW > 0 ? "1px solid " + C.panelBorder : "none"
        },
        children: react_jsx_runtime.jsx("div", {
          style: { width: SHEET_SEARCH_W, height: "100%", display: "flex", flexDirection: "column", minHeight: 0 },
          children: marksCol ? [
            // the same column, the other tenant: a quiet title line with the count,
            // then the saved rows. No controls — the star in the chrome closes it.
            react_jsx_runtime.jsx("div", {
              key: "col-marks-head",
              style: {
                flex: "none",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px 9px",
                borderBottom: "1px solid " + C.panelBorder,
                fontSize: 12.5,
                fontWeight: 600,
                color: C.text
              },
              children: [
                react_jsx_runtime.jsx("span", { key: "t", children: T("marks.title") }, "mh-t"),
                react_jsx_runtime.jsx("span", {
                  key: "n",
                  style: { fontSize: 11, fontWeight: 400, color: C.muted },
                  children: markCount
                }, "mh-n")
              ]
            }),
            react_jsx_runtime.jsx("div", {
              key: "col-marks-body",
              className: "dqt-sheet-marks-body",
              style: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", padding: "2px 6px 8px" },
              children: markRowsEl
            })
          ] : [
            searchRowEl,
            // empty until something is typed — no placeholder note in the way
            react_jsx_runtime.jsx("div", {
              className: "dqt-sheet-results",
              style: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", padding: "0 8px 8px", direction: "ltr" },
              children: resultsEl
            }, "col-results")
          ]
        })
      }) : null;
      // Whether the one-shot "back to where I left this surface" button is on: measured here,
      // after every piece of this pass's chrome geometry is known, and against the memory of
      // the surface that is actually on screen (see the restore block near the top).
      var showBack = awayFromRestore(listRef.current);
      // the outline and the search column share one row in BOTH layouts, so the list
      // is never moved between parents when the curtain opens or closes
      var dayStripEl = react_jsx_runtime.jsx("div", {
        "data-dqt-daystrip": "1",
        style: {
          flex: "none",
          // the space is reserved even while empty, so the list never jumps when
          // the first label scrolls under the edge. A STRING on purpose: the group
          // header's own height is the number 18, and several checks use that to
          // find header rows — the strip must not be mistaken for one.
          height: "18px",
          display: "flex",
          alignItems: "center",
          padding: sheetOpen ? "0 20px" : "0 10px",
          fontSize: 11,
          lineHeight: "14px",
          color: C.muted,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          pointerEvents: "none"
        },
        // the bookmark view is a different list with its own scroll: the day label
        // would go on showing the last day the outline was scrolled to
        children: onlyMarks ? "" : dayStripText
      });
      // The outline AND its lane travel together. Across the curtain the pair is one
      // centred column (90% of the sheet at most): centring the LIST alone used to
      // leave the lane parked at the sheet's edge, nowhere near the rows it describes,
      // and opening the search column only looked closer because everything shrank.
      // In the docked panel the pane is simply the full row, so the lane sits right
      // beside the outline there too.
      var outlinePaneEl = react_jsx_runtime.jsx("div", {
        className: "dqt-outline-pane",
        // `position: relative` is what lets the bookmark overlay cover the list
        // without becoming part of its scrolled content
        style: {
          position: "relative",
          flex: "1 1 auto",
          minWidth: 0,
          minHeight: 0,
          display: "flex",
          flexDirection: "row",
          alignItems: "stretch",
          width: sheetOpen ? "100%" : undefined,
          maxWidth: sheetOpen ? "90%" : undefined,
          margin: sheetOpen ? "0 auto" : undefined,
          boxSizing: sheetOpen ? "border-box" : undefined
        },
        children: [listEl, marksOverlayEl, scrollBarEl]
      });
      var bodyRowEl = react_jsx_runtime.jsx("div", {
        className: "dqt-body-row",
        style: { position: "relative", flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "row", alignItems: "stretch" },
        children: [outlinePaneEl, sheetSearchColEl]
      });
      // one geometry for the panel and its shadow twin, merged (never duplicated)
      var mergeStyle = function (base, extra) {
        var out = {};
        var k;
        for (k in base) if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
        for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) out[k] = extra[k];
        return out;
      };
      var panelGeoStyle = {
        position: "fixed",
        top: zLen(baseTopPx),
        left: zLen(panelLeft),
        width: zLen(geoW),
        maxHeight: zLen(vMaxH),
        height: panelH > 0 ? zLen(panelH) : undefined,
        zoom: zoom === 1 ? undefined : zoom,
        borderRadius: RADIUS_PANEL,
        transform: panelTransform,
        transition: viewFading ? "opacity 0.3s ease" : panelTransition,
        // held back while the edge handle slips home (see edgeLeaving): the panel is
        // already at its open geometry here, only the animation waits
        transitionDelay: edgeLeaving ? EDGE_OUT_MS + "ms" : undefined
      };
      // The outer shadow lives on a transparent twin BEHIND the panel. On the panel
      // itself it could not survive the collapse clip, and the clip's inset must be
      // the TRAVEL distance for the visible edge to keep its line. The twin is
      // clipped by the SAME wipe — its cut sitting 8px out (that side's own reach),
      // so the halo spills exactly as far as it would around the visible shape and
      // follows that shape through the slide: no shadow left standing past the tuck
      // line while the panel has gone, and no cut at the edges.
      //
      // The three sides the wipe never touches bleed far out instead (24px covers
      // the deepest reach — 15px below with the offset, more at the bottom corners),
      // so nothing of the halo is sliced at rest either.
      //
      // One halo on ALL four sides — evenly, corners included (a card lifted off
      // the conversation; no downward bias, or the top corners stay bare). Dark
      // scheme gets a WHITE one — the theme's own raised language.
      //
      // SHADOW_REACH: how far the edge OPPOSITE the wipe is pulled in while the panel
      // is parked, so the twin's halo cannot spill past the tuck line once the panel
      // body has been clipped away.
      // SHADOW_BLEED: how far all four sides bleed while the panel is at rest — the
      // deepest reach of the halo (15px below with the offset, more at the corners).
      var SHADOW_REACH = 8;
      var SHADOW_BLEED = 24;
      // The WIPE side is the one the panel slides through. It is clipped by exactly the
      // same wipe as the panel while anything is moving — zero reach, so the halo is
      // never drawn where the panel itself is still hidden (any reach there reads as an
      // outer frame arriving before the surface). The halo the reader wants lives on the
      // OTHER three sides during the slide, and on this side only once the slide has
      // LANDED, when it relaxes to the full bleed.
      //
      // The relaxation waits for `shadowSettled` (set by the timer in the hook block
      // above) instead of riding the same transition: transitioning it together was
      // what let the halo lead the panel's clipped edge.
      var shadowDockSide = (geoOpen && shadowSettled)
        ? -SHADOW_BLEED
        : (geoOpen ? 0 : (dockRight ? travelPx : clipWipe));
      // Keep the four-sided halo while open. During a tuck, move the wipe edge
      // with the panel AND bring the opposite horizontal clip edge inward to meet
      // it at the parked position. Leaving that edge at -24px let the shadow twin
      // paint a visible strip after the panel body had been clipped away (wider on
      // the right dock, a thin sliver on the left dock).
      var shadowClip = dockRight
        ? "inset(" + zLen(-SHADOW_BLEED) + " " + zLen(shadowDockSide) + " " + zLen(-SHADOW_BLEED) + " " + zLen(geoOpen ? -SHADOW_BLEED : SHADOW_REACH) + ")"
        : "inset(" + zLen(-SHADOW_BLEED) + " " + zLen(geoOpen ? -SHADOW_BLEED : -SHADOW_REACH) + " " + zLen(-SHADOW_BLEED) + " " + zLen(shadowDockSide) + ")";
      // The panel's blur lives OUTSIDE the clipping wrapper (see the portal list):
      // inside it, any backdrop-filter promotes a layer in that subtree and the
      // panel drops beneath the conversation. As a body-level twin with the same
      // geometry it samples the page normally, and the panel's own translucent
      // fill is painted over it.
      // A body-level blur twin was tried and removed: it composites as a SECOND
      // pass, so the panel's own translucency showed the page straight through
      // while the twin showed it blurred — the reader sees "one blurred layer and
      // one clear layer" stacked. A surface can only read as ONE material when the
      // blur and the fill are painted by the same element, and that is impossible
      // for the docked panel where it currently lives (a backdrop-filter anywhere
      // inside its clipping wrapper drops the panel under the conversation).
      // The blur twin. It lives as a DIRECT child of the clipping shell — the same
      // depth as the curtain, which is the only place in this subtree where a
      // backdrop-filter has been observed to sample the page without dragging the
      // panel under the conversation. The panel's own fill is painted over it, so
      // a twin that fails costs the blur only.
      var panelGlassTwinEl = (!sheetOpen && C.glassOn && panelBlurH > 0)
        ? react_jsx_runtime.jsx("div", {
          "data-dqt-panel-glass": "1",
          style: mergeStyle(panelGeoStyle, {
            zIndex: Z_PANEL - 1,
            height: zLen(panelBlurH),
            background: "transparent",
            backdropFilter: C.panelBlur,
            WebkitBackdropFilter: C.panelBlur,
            opacity: panelOpacity,
            pointerEvents: "none",
            borderRadius: RADIUS_PANEL,
            clipPath: panelClip
          })
        })
        : null;
      // NO live blur on the docked panel itself — settled by experiment, not preference.
      // Every placement was tried in the real host: on the panel itself, on a
      // child layer, and on a sibling twin behind it. All three made the panel
      // disappear, and a child layer inside the panel's own `opacity` group
      // produced no blur at all (an element with opacity is a backdrop root, so
      // the filter sampled that element's own content). The panel lives inside a
      // clipping, fixed wrapper that the host's compositor keeps below the
      // conversation; anything that promotes a layer in there loses the stack.
      // So the panel keeps a translucent FILL (which reads as glass on its own:
      // the rim, the gutter shadow and the see-through body do the work) and the
      // live blur stays on the curtain, the transient surface — exactly the split
      // Windows makes between Mica (persistent) and Acrylic (transient).
      var panelShadowEl = react_jsx_runtime.jsx("div", {
        "data-dqt-panel-shadow": "1",
        style: mergeStyle(panelGeoStyle, {
          zIndex: Z_PANEL - 1,
          background: "transparent",
          opacity: panelOpacity,
          pointerEvents: "none",
          clipPath: shadowClip,
          // the halo is the panel's lift; the offset line adds the gutter shadow on
          // the conversation side, so the sheet reads as hovering over the transcript
          boxShadow: (isDarkScheme()
            ? "0 0 24px -4px rgba(255, 255, 255, 0.16), 0 0 10px -2px rgba(255, 255, 255, 0.10)"
            : "0 0 24px -4px rgba(0, 0, 0, 0.38), 0 0 10px -2px rgba(0, 0, 0, 0.26)")
            + (dockRight
              ? ", -12px 0 20px -14px rgba(0, 0, 0, 0.45)"
              : ", 12px 0 20px -14px rgba(0, 0, 0, 0.45)")
        })
      });
      var panelEl = react_jsx_runtime.jsx("div", {
        ref: panelRootRef,
        // a marker for the reader's own console checks (and for support): the panel
        // root used to have no attribute at all, so a lookup by class silently
        // returned null and read as "the panel is gone"
        "data-dqt-panel": "1",
        // the panel takes focus on any click inside it (except into a text field), so
        // ↑/↓/Enter/Esc keep working right after a mouse interaction instead of only
        // when the user tabs into the widget first
        tabIndex: -1,
        onKeyDown: onPanelKeyDown,
        onMouseDown: function (e) {
          var t = e.target;
          var tag = t && t.tagName ? String(t.tagName).toUpperCase() : "";
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
          var root = panelRootRef.current;
          if (root && typeof root.focus === "function") root.focus();
        },
        style: sheetOpen ? {
          // inside the sheet the panel IS the content: the wrapper owns position, size and
          // the drop-in animation, while the curtain's own scale (a separate preference)
          // zooms what is inside it — the box the wrapper gives it stays as it is
          position: "relative",
          width: "100%",
          flex: "1 1 auto",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          // transparent on purpose: inside the curtain the CURTAIN is the glass, and
          // an opaque child would paint over it
          background: "transparent",
          border: "none",
          borderRadius: 0,
          zIndex: Z_PANEL,
          overflow: "hidden",
          color: C.text,
          opacity: 1,
          // the curtain's own scale (the docked panel's does not apply here)
          zoom: sheetZoom === 1 ? undefined : sheetZoom,
          pointerEvents: chatViewActive ? "auto" : "none"
        } : mergeStyle(panelGeoStyle, {
          display: "flex",
          flexDirection: "column",
          // the filler colour is ALWAYS here (glassBg falls back to the opaque
          // panel colour where blur is unavailable); the blur rides on the child
          background: C.glassBg,
          border: "none",
          zIndex: Z_PANEL,
          overflow: "hidden",
          color: C.text,
          opacity: panelOpacity,
          // makes this element a stacking context so the glass layer's z-index:-1
          // stays inside it (behind the rows, in front of the page)
          isolation: "isolate",
          clipPath: panelClip,
          pointerEvents: chatViewActive ? "auto" : "none"
        }),
        onMouseEnter: function () { setHovered(true); },
        onMouseLeave: function () { setHovered(false); },
        onClickCapture: function (e) {
          // jump handled in the capture phase (bubble-phase handlers are unreliable here)
          var t = e.target;
          // the "to the section's end" control sits INSIDE a jumpable row, and the
          // row's own jump would otherwise fire first (capture runs top-down), so
          // this branch is checked first and takes the event entirely
          var endBtn = (t && t.closest) ? t.closest("[data-dqt-end]") : null;
          if (endBtn && endBtn.dataset) {
            e.preventDefault();
            e.stopPropagation();
            if (endBtn.dataset.endTurn !== undefined) {
              endJumpTurn(endBtn.dataset.endKey);
            } else {
              endJumpRow(endBtn.dataset.endKey, endBtn.dataset.endIdx !== undefined ? Number(endBtn.dataset.endIdx) : 0);
            }
            // same hand-back rule as picking a row: the curtain closes
            if (sheetOpen) closeSheet();
            return;
          }
          var item = (t && t.closest) ? t.closest("[data-jump-key]") : null;
          if (item && item.dataset && item.dataset.jumpKey) {
            e.preventDefault();
            e.stopPropagation();
            var idx = item.dataset.jumpIdx !== undefined ? Number(item.dataset.jumpIdx) : 0;
            jump(item.dataset.jumpKey, idx);
            // a curtain hands you back to the conversation once you picked a row
            if (sheetOpen) closeSheet();
            return;
          }
          // ANY other row (group header, in-session result, cross-session hit)
          // carries its own click handler and keeps it — no stopPropagation here —
          // but picking a row still hands the reader back to the conversation
          if (sheetOpen && t && t.closest && t.closest("[data-nav-row]")) closeSheet();
        },
        children: [
          sheetOpen ? sheetChromeEl : dockHeaderEl,
          // the docked panel keeps its search band under the header; across the
          // curtain the same row lives at the top of the pushed-in search column
          sheetOpen ? null : searchRowEl,
          // the day strip: the "which day am I in" label, OUTSIDE the scroller.
          // A sticky label would have to be opaque to hide the rows passing under
          // it, and an opaque strip on a translucent surface is the band that reads
          // as a cut. Out here it needs no fill at all — it is just text on the
          // same material — while still staying put for as long as the reader
          // scrolls, and the list fades its first rows out before they reach it.
          dayStripEl,
          bodyRowEl,
          // "back to the newest row": floats over the list's lower-right corner and
          // fades in the moment the newest turns fall below the fold. Kept MOUNTED
          // and toggled by opacity/pointer-events — an unmounted button has nothing
          // to animate, and (like the level picker) its animation must not depend on
          // inline keyframes that every re-render rewrites.
          react_jsx_runtime.jsx("button", {
            onClick: scrollToBottom,
            className: "dqt-bottom-btn",
            "data-at-bottom": atBottom ? "on" : "off",
            title: T("outline.bottom"),
            tabIndex: atBottom ? -1 : 0,
            "aria-hidden": atBottom ? "true" : undefined,
            onMouseEnter: function (e) {
              e.currentTarget.style.color = C.accent;
              e.currentTarget.style.borderColor = C.groupEdgeSoft;
            },
            onMouseLeave: function (e) {
              e.currentTarget.style.color = C.text;
              e.currentTarget.style.borderColor = C.panelBorder;
            },
            style: {
              position: "absolute",
              // clear of the resize handle in the very corner (16x16); across the
              // curtain it also clears the pushed-in search column
              right: (sheetOpen && sheetColW > 0 ? SHEET_SEARCH_W : 0) + 18,
              bottom: 12,
              // the curtain scales up every other control (24 -> 32); this floating button
              // was the one left behind at the docked size
              width: sheetOpen ? 34 : 26,
              height: sheetOpen ? 34 : 26,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              // OPAQUE surface + outline + lift, the same vocabulary as the hover card:
              // a translucent chip disappeared into the rows behind it (and the panel's
              // own idle transparency multiplied it away). The surface is the host's
              // RAISED menu colour, not the panel background — a fill identical to the
              // panel it sits on reads as "no fill" and the button looks see-through.
              background: "var(--dsw-specific-menu, rgba(44, 49, 60, 0.99))",
              border: "1px solid " + C.panelBorder,
              borderRadius: "50%",
              cornerShape: "round",
              color: C.text,
              cursor: "pointer",
              zIndex: 6,
              boxShadow: "0 3px 10px rgba(0, 0, 0, 0.30)",
              opacity: atBottom ? 0 : 1,
              transform: atBottom ? "translateY(6px)" : "translateY(0)",
              pointerEvents: atBottom ? "none" : "auto",
              transition: "opacity 0.22s ease, transform 0.22s ease, background 0.18s ease, color 0.18s ease, border-color 0.18s ease"
            },
            children: react_jsx_runtime.jsx("svg", {
              width: sheetOpen ? 18 : 14,
              height: sheetOpen ? 18 : 14,
              viewBox: "0 0 14 14",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: 1.8,
              strokeLinecap: "round",
              strokeLinejoin: "round",
              style: { display: "block" },
              children: [
                react_jsx_runtime.jsx("polyline", { points: "3.5,4.5 7,8 10.5,4.5" }),
                react_jsx_runtime.jsx("line", { x1: 3.5, y1: 11, x2: 10.5, y2: 11 })
              ]
            })
          }),
          // "back to the place I scrolled to": the mirror of the button above, in the
          // list's upper-right corner, arrow pointing UP. It appears only while the list is
          // far from the position the reader last reached by wheel/key — the follow and the
          // curtain handoff both move the outline for the reader, and until now there was no
          // way back to where they had been browsing. Same surface vocabulary and same
          // curtain scaling as the bottom button.
          react_jsx_runtime.jsx("button", {
            onClick: backToBrowse,
            className: "dqt-top-btn",
            "data-at-mine": showBack ? "off" : "on",
            title: T("outline.backToMine"),
            tabIndex: showBack ? 0 : -1,
            "aria-hidden": showBack ? undefined : "true",
            onMouseEnter: function (e) {
              e.currentTarget.style.color = C.accent;
              e.currentTarget.style.borderColor = C.groupEdgeSoft;
            },
            onMouseLeave: function (e) {
              e.currentTarget.style.color = C.text;
              e.currentTarget.style.borderColor = C.panelBorder;
            },
            style: {
              position: "absolute",
              right: (sheetOpen && sheetColW > 0 ? SHEET_SEARCH_W : 0) + 18,
              // below whatever chrome this surface has: `listTop` is measured in visual
              // pixels, so it is divided by the live factor to land where it was measured
              top: liveLen(listTop + 12),
              width: sheetOpen ? 34 : 26,
              height: sheetOpen ? 34 : 26,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              background: "var(--dsw-specific-menu, rgba(44, 49, 60, 0.99))",
              border: "1px solid " + C.panelBorder,
              borderRadius: "50%",
              cornerShape: "round",
              color: C.text,
              cursor: "pointer",
              zIndex: 6,
              boxShadow: "0 3px 10px rgba(0, 0, 0, 0.30)",
              opacity: showBack ? 1 : 0,
              transform: showBack ? "translateY(0)" : "translateY(-6px)",
              pointerEvents: showBack ? "auto" : "none",
              transition: "opacity 0.22s ease, transform 0.22s ease, background 0.18s ease, color 0.18s ease, border-color 0.18s ease"
            },
            children: react_jsx_runtime.jsx("svg", {
              width: sheetOpen ? 18 : 14,
              height: sheetOpen ? 18 : 14,
              viewBox: "0 0 14 14",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: 1.8,
              strokeLinecap: "round",
              strokeLinejoin: "round",
              style: { display: "block" },
              children: [
                react_jsx_runtime.jsx("polyline", { points: "3.5,9.5 7,6 10.5,9.5" }),
                react_jsx_runtime.jsx("line", { x1: 3.5, y1: 3, x2: 10.5, y2: 3 })
              ]
            })
          }),
          toastEl,
          // Polite live region: match stepping, result counts and cursor moves land
          // here. Visually hidden (`.dqt-sr`) — it exists for assistive tech only.
          react_jsx_runtime.jsx("span", {
            className: "dqt-sr",
            role: "status",
            "aria-live": "polite",
            "aria-atomic": "true",
            children: liveText
          }),
          // resize handles (right edge: width, bottom edge: height)
          // Their grab strips keep their SCREEN thickness under the scale factor:
          // they are part of the panel's box, not of its magnified content.
          sheetOpen ? null : react_jsx_runtime.jsx("div", {
            style: {
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: zLen(8),
              cursor: "col-resize",
              touchAction: "none",
              zIndex: 2
            },
            onPointerDown: onResizeWDown,
            title: T("resize.w")
          }),
          sheetOpen ? null : react_jsx_runtime.jsx("div", {
            style: {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: zLen(8),
              cursor: "row-resize",
              touchAction: "none",
              zIndex: 2
            },
            onPointerDown: onResizeHDown,
            title: T("resize.h")
          }),
          // corner handle: resize width AND height at once (dock-only too)
          sheetOpen ? null : react_jsx_runtime.jsx("div", {
            style: {
              position: "absolute",
              right: 0,
              bottom: 0,
              width: zLen(16),
              height: zLen(16),
              cursor: "nwse-resize",
              touchAction: "none",
              zIndex: 3
            },
            onPointerDown: onResizeCornerDown,
            title: T("resize.wh")
          })
        ]
      });

      // ---- edge collapse handle ------------------------------------------------
      // It emerges from BEHIND the conversation area's edge and slips back into it, the
      // same vocabulary the docked panel uses when it collapses: the box is parked
      // EDGE_W outside the line and clipped at it, so the 12px pill is progressively
      // revealed as it slides out. A plain fade-in-place made it read as appearing and
      // vanishing ON the divider line. `open` also drives it (fade + slide home) and
      // `edgeGone` keeps the element in the tree until that motion has played.
      var EDGE_W = 26;
      // a narrow conversation column leaves no room for a handle floating over the text:
      // below the threshold it slides back into the divider (its usual motion), while the
      // droplet above the conversation stays put as the way in
      var edgeShown = !open && panelMode && handleShown && chatViewActive && !narrowWindow;
      // The pill is 12px centred in the 26px box, so its edge sits 7px inside the box
      // edge. Left dock: the panel opens at `area + 8`, so parking the box 1px out puts
      // the pill's left edge exactly on the panel's own left edge — one line.
      //
      // Right dock used to be held 52px clear of the area's right edge because the
      // chat's own turn rail lived on that side. Since DSH 0.3 that rail moved to the
      // LEFT (and is hidden while this panel exists — see applyNavCss), so the right
      // side has nothing to clear any more and the pill mirrors the left dock: 1px
      // past the edge, meeting the panel's own edge on one line.
      var edgeLineLeft = (viewport ? viewport.left : 0) + 1;
      var edgeLineRight = (viewport ? viewport.right + 1 : 60);
      var edgeEl = panelMode && (!open || !edgeGone) ? react_jsx_runtime.jsx("div", {
        style: {
          position: "fixed",
          width: EDGE_W,
          height: 92,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          zIndex: Z_HANDLE,
          // the ratio counts from the BOTTOM (0% = bottom, 100% = top) — at 0.5 this
          // is the same centred spot the handle always had. The 100% end still lands
          // exactly on the area's top edge; only the far end is floored, because the
          // handle is the ONLY way back to a collapsed panel and may never be pushed
          // off the bottom by a stored rect that is one layout generation behind.
          top: Math.max(0, Math.min(Math.max(0, window.innerHeight - 100),
            (viewport
              ? viewport.top + (viewport.height - 92) * handleFromTop
              : (window.innerHeight - 92) * handleFromTop))) + "px",
          // clipped at the line it hides behind: parked EDGE_W further out, the whole
          // box falls inside the clipped strip, so it is invisible without a fade
          clipPath: dockRight
            ? (edgeShown ? "inset(0 0 0 0)" : "inset(0 " + EDGE_W + "px 0 0)")
            : (edgeShown ? "inset(0 0 0 0)" : "inset(0 0 0 " + EDGE_W + "px)"),
          opacity: (chatViewActive && !open) ? 1 : 0,
          pointerEvents: edgeShown ? "auto" : "none",
          transition: "left 0.22s " + EASE + ", right 0.22s " + EASE + ", clip-path 0.22s " + EASE + ", opacity 0.18s ease",
          ...(dockRight
            ? { right: edgeShown ? edgeLineRight : edgeLineRight - EDGE_W }
            : { left: edgeShown ? edgeLineLeft : edgeLineLeft - EDGE_W })
        },
        title: T("handle.expand"),
        onClick: function () { openFromEdge(); },
        onMouseEnter: function () { if (edgeRef.current) edgeRef.current.style.opacity = "1"; },
        onMouseLeave: function () { if (edgeRef.current) edgeRef.current.style.opacity = "0.5"; },
        children: react_jsx_runtime.jsx("div", {
          ref: edgeRef,
          style: {
            width: 12,
            height: 80,
            borderRadius: 999,
            cornerShape: "round",
            background: "var(--dsw-alias-border-l2, rgba(160,160,160,0.55))",
            opacity: handleShown ? 0.5 : 0,
            transition: "opacity 0.35s ease, background 0.25s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--dsw-alias-label-secondary, #9aa0ab)",
            cursor: "pointer"
          },
          children: react_jsx_runtime.jsx("svg", {
            width: 9,
            height: 24,
            viewBox: "0 0 9 24",
            style: { display: "block" },
            children: react_jsx_runtime.jsx("path", {
              // tip points OUTWARD (toward where the panel will pop out):
              // docked left -> points right; docked right -> points left
              d: roundedTrianglePath(dockRight
                ? [{ x: 7, y: 4 }, { x: 1.5, y: 12 }, { x: 7, y: 20 }]
                : [{ x: 2, y: 4 }, { x: 7.5, y: 12 }, { x: 2, y: 20 }], 2.2),
              fill: "currentColor"
            })
          })
        })
      }) : null;

      // where the curtain hangs from: just under the view tabs, with a floor so the
      // tabs can never eat the whole surface
      var convTopPx = viewport ? viewport.top : 0;
      var sheetTopPx = viewport
        ? Math.max(convTopPx, Math.min(sheetStrip ? sheetStrip.bottom : convTopPx, convTopPx + viewport.height - 160))
        : 0;
      // The handle sits INSIDE the tab strip, bottom edge on that same line, so no
      // conversation text can ever run under it. The strip measured 25px tall on this
      // build, so the hit box fits the band instead of the other way round (a fixed
      // 26px box poked 3px below the line, straight back into the text it was moved
      // away from); the 12px pill inside is bottom-aligned, so the visible control
      // rests ON the line. Falls back to hanging below the line if the strip was never
      // measured.
      var HANDLE_BOX_MAX = 26;
      var stripH = sheetStrip ? Math.max(0, sheetStrip.bottom - sheetStrip.top) : 0;
      var handleH = sheetStrip ? Math.max(16, Math.min(HANDLE_BOX_MAX, stripH)) : HANDLE_BOX_MAX;
      var handleTopPx = sheetStrip ? sheetStrip.bottom - handleH : sheetTopPx;

      // The curtain runs edge to edge of its area: the conversation column sits a
      // couple of pixels inside the window (the host's own outer padding), and that
      // sliver used to read as a gap beside the curtain. An inset this small IS the
      // padding — it bleeds under the curtain on either side; a real column (the
      // sidebar, the docked panel) stays respected.
      var SHEET_EDGE_PAD_MAX = 12;
      var sheetInset = function (px) { return px <= SHEET_EDGE_PAD_MAX ? 0 : px; };

      // ---- curtain handle resting on the view tab strip's line -----------------
      // A droplet held to the line by surface tension rather than a floating pill: the
      // silhouette flares out into two concave fillets that meet the strip's lower line
      // tangentially, and the little triangle says "this drops down". Laid out so its
      // base sits exactly ON that line (the svg's own bottom edge), centred on the
      // conversation area — the band above the line is host chrome and never carries
      // transcript text, which is what made the old handle unreadable.
      // 140 wide and only 13.5 tall: the reader asked for a wider, flatter droplet
      // (it started at 92, then 120).
      var DROP_W = 140;
      var topHandleEl = curtainMode && (!sheetOpen || !sheetHandleGone) && chatViewActive ? react_jsx_runtime.jsx("div", {
        className: "dqt-sheet-handle",
        "data-sheet-handle": "on",
        style: {
          position: "fixed",
          width: DROP_W,
          height: handleH,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          boxSizing: "border-box",
          cursor: "pointer",
          zIndex: Z_HANDLE,
          top: handleTopPx,
          transformOrigin: "50% 100%",
          // The press is SLOW FIRST, THEN FAST, and it is the pop keyframe below read
          // backwards: `cubic-bezier(0.75, 0, 1, 0.45)` mirrors exactly onto the pop's
          // `cubic-bezier(0, 0.55, 0.25, 1)`, so the two directions are one motion and
          // its rewind rather than two lookalike eases. Over the 200ms: 86% of the clock
          // buys the first 40% of the squash, and the last 40% lands inside ~11ms. The
          // fade is held back past the press so the squash is never hidden behind it.
          opacity: sheetOpen ? 0 : 1,
          transition: "transform 0.2s cubic-bezier(0.75, 0, 1, 0.45), opacity 0.12s ease 0.2s",
          // centred on the conversation area, and clamped like the side handle: it is
          // the only entry point to the curtain, so it stays inside the window even
          // if the stored area rect is one layout generation behind
          left: Math.max(8, Math.min(Math.max(8, window.innerWidth - DROP_W - 8),
            viewport
              ? sheetInset(viewport.left) + (Math.max(320, window.innerWidth - sheetInset(viewport.left) - sheetInset(viewport.right)) - DROP_W) / 2
              : (window.innerWidth - DROP_W) / 2)) + "px"
        },
        title: T("sheet.openHandle"),
        onClick: function () {
          var el = sheetHandleRef.current;
          // Pressed FLUSH into the line — `scaleY(0)`, not a small remainder. At 0.12 the
          // 17px droplet still had ~2px of dome sitting on the strip once the press had
          // landed, and because the element only leaves the tree a beat later, that
          // sliver hung there motionless and was then removed in a single frame: the
          // "it stops, then it is suddenly gone" the reader reported. Collapsed to zero
          // it sinks out of sight exactly when the press lands, and its hit area goes
          // with it.
          if (el && el.parentElement && el.parentElement.style) el.parentElement.style.transform = "scaleY(0)";
          setSheetHandleGone(false);
          // The press has to be SEEN before the curtain takes the stage. With the panel
          // open it already is: the panel's own 300ms tuck comes first. Collapsed, the
          // curtain used to drop on this very frame and cover the droplet (z 16 over
          // 12), which is why the press "had no animation" — so here the curtain waits
          // for the press to play out.
          if (open) openSheet();
          else {
            if (dropOpenRef.current) clearTimeout(dropOpenRef.current);
            dropOpenRef.current = setTimeout(function () {
              dropOpenRef.current = null;
              openSheet();
            }, DROP_OUT_MS);
          }
        },
        onMouseEnter: function () { if (sheetHandleRef.current) sheetHandleRef.current.style.opacity = "1"; },
        onMouseLeave: function () { if (sheetHandleRef.current) sheetHandleRef.current.style.opacity = "0.5"; },
        children: react_jsx_runtime.jsx("svg", {
          ref: sheetHandleRef,
          width: DROP_W,
          height: 17,
          viewBox: "0 0 140 17",
          // flush with the box's bottom edge, i.e. exactly on the strip's line
          style: { display: "block", opacity: 0.5, transition: "opacity 0.25s ease", cursor: "pointer" },
          children: [
            react_jsx_runtime.jsx("path", {
              // base from x=8 to x=132 (124px), dome up at y=3.5, both sides flaring
              // into concave fillets that become horizontal where they touch the line
              d: "M8 17 Q30 17 42 9 C50 4.5 58 3.5 70 3.5 C82 3.5 90 4.5 98 9 Q110 17 132 17 Z",
              fill: "var(--dsw-alias-border-l2, rgba(160,160,160,0.55))"
            }, "drop"),
            react_jsx_runtime.jsx("path", {
              // the side handle's own triangle, turned a quarter turn and taken down a
              // shade — 14 x 4.5 against its 5.5 x 16 — so it reads as the same
              // affordance without crowding the smaller droplet it sits in; same rounded
              // corners as the side handle's tip (see roundedTrianglePath)
              d: roundedTrianglePath([{ x: 63, y: 8.5 }, { x: 77, y: 8.5 }, { x: 70, y: 13 }], 1.9),
              fill: "var(--dsw-alias-label-secondary, #9aa0ab)"
            }, "tip")
          ]
        })
      }) : null;

      // ---- hover preview card ------------------------------------------------
      // Rendered INSIDE the body portal (position: fixed) so the outline's own
      // scroll container can never clip it, and pointer-events: none so it can
      // never steal the hover that opened it.
      // One card body, used for both the hover card and the pinned one: same width,
      // same fields, same layering. `opts.pinned` turns it into the frozen copy (it
      // takes pointer events, so its text can be selected and its pin can be clicked);
      // the hover card stays click-through except for its pin button.
      var renderPreviewCard = function (card, opts) {
        // the per-render palette (accent + glass) has to be handed in: this body
        // closed over the module-level C, whose glass fields are undefined, so the
        // card silently fell back to the opaque colour while everything else was
        // translucent
        var P = (opts && opts.palette) || C;
        var cardW = 264;
        var top = Math.max(8, Math.min(card.top - 4, window.innerHeight - 210));
        var left = dockRight
          ? Math.max(8, card.left - cardW - 10)
          : Math.min(window.innerWidth - cardW - 8, card.right + 10);
        // With a card already pinned, a second one on the same band would cover it: put
        // the hover card on whichever side of the pinned card has more room (measured,
        // so a short pinned card does not push the second one further than needed).
        if (!opts.pinned && pinnedCard && pinnedVisible && !pinnedClosing) {
          var pinRect = pinnedRef.current && pinnedRef.current.getBoundingClientRect ? pinnedRef.current.getBoundingClientRect() : null;
          var pinTop = pinRect && pinRect.height > 0 ? pinRect.top : Math.max(8, Math.min(pinnedCard.top - 4, window.innerHeight - 210));
          var pinH = pinRect && pinRect.height > 0 ? pinRect.height : 210;
          var pinLeft = pinRect && pinRect.width > 0
            ? pinRect.left
            : (dockRight ? Math.max(8, pinnedCard.left - cardW - 10) : Math.min(window.innerWidth - cardW - 8, pinnedCard.right + 10));
          var overlaps = Math.abs(pinLeft - left) < cardW && top < pinTop + pinH + 6 && pinTop < top + 210 + 6;
          if (overlaps) {
            var belowRoom = window.innerHeight - 8 - (pinTop + pinH + 8);
            var aboveRoom = pinTop - 8 - 8;
            top = belowRoom >= aboveRoom
              ? Math.max(8, Math.min(pinTop + pinH + 8, window.innerHeight - 210 - 8))
              : Math.max(8, pinTop - 210 - 8);
          }
        }
        var body = card.preview || card.sub || "";
        var kids = [
          react_jsx_runtime.jsx("div", {
            style: { display: "flex", alignItems: "flex-start", gap: 6 },
            children: [
              react_jsx_runtime.jsx("div", {
                style: { flex: "1 1 auto", minWidth: 0, fontSize: 12, fontWeight: 600, color: P.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                children: card.title
              }, "hc-t"),
              react_jsx_runtime.jsx("button", {
                "data-dqt-pin": opts.pinned ? "on" : "off",
                title: opts.pinned ? T("preview.unpin") : T("preview.pin"),
                onClick: function (e) {
                  e.preventDefault();
                  e.stopPropagation();
                  if (opts.pinned) unpinCard();
                  else pinFromCard(card);
                },
                style: {
                  flex: "none",
                  width: 20,
                  height: 20,
                  marginTop: -2,
                  marginRight: -4,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "none",
                  borderRadius: 6,
                  background: opts.pinned ? P.hover : "transparent",
                  color: opts.pinned ? P.text : P.muted,
                  cursor: "pointer",
                  // the hover card is click-through except for this button, so reaching
                  // for it does not depend on the row staying hovered
                  pointerEvents: "auto",
                  padding: 0,
                  fontSize: 11,
                  lineHeight: "20px"
                },
                // A ring with a FILLED core, drawn rather than typed: the ◉/○ glyphs
                // could only be one colour, and the pin's filled state is exactly the
                // place the theme colour should show. Outline only when it is not pinned.
                children: [react_jsx_runtime.jsx("svg", {
                  key: "pin-ico",
                  width: 13,
                  height: 13,
                  viewBox: "0 0 16 16",
                  style: { display: "block" },
                  fill: "none",
                  children: [
                    react_jsx_runtime.jsx("circle", {
                      key: "ring",
                      cx: 8, cy: 8, r: 5.4,
                      stroke: "currentColor",
                      strokeWidth: 1.4
                    }),
                    opts.pinned ? react_jsx_runtime.jsx("circle", {
                      key: "core",
                      cx: 8, cy: 8, r: 2.9,
                      fill: P.accent
                    }) : null
                  ]
                })]
              }, "hc-pin")
            ]
          }, "hc-head")
        ];
        if (card.meta) {
          kids.push(react_jsx_runtime.jsx("div", {
            style: { fontSize: 10, color: P.muted, opacity: 0.8, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
            children: card.meta
          }, "hc-m"));
        }
        kids.push(react_jsx_runtime.jsx("div", {
          style: { fontSize: 11, lineHeight: "16px", color: P.text, opacity: 0.9, marginTop: 4, maxHeight: 116, overflow: "hidden" },
          children: body || (card.ghost ? T("turn.loadTip") : "")
        }, "hc-b"));
        if (card.ghost) {
          kids.push(react_jsx_runtime.jsx("div", {
            style: { fontSize: 10, color: P.muted, opacity: 0.7, marginTop: 4 },
            children: T("preview.truncated")
          }, "hc-n"));
        }
        return react_jsx_runtime.jsx("div", {
          className: "dqt-hover" + (opts.closing ? " dqt-hover-closing" : "") + (opts.pinned ? " dqt-hover-pinned" : "")
            // a card adopted from the hover card is already on screen: skip its entrance
            + (opts.pinned && !card.fresh ? " dqt-hover-static" : ""),
          "data-dqt-pinned": opts.pinned ? "on" : undefined,
          ref: opts.pinned ? pinnedRef : undefined,
          onMouseEnter: opts.pinned ? undefined : function () {
            // the pointer reached the card: keep it open so its pin can be clicked
            disarmHoverClose();
          },
          onMouseLeave: opts.pinned ? undefined : function () { hoverEnd(); },
          style: {
            position: "fixed",
            top: top,
            left: left,
            width: cardW,
            padding: "8px 10px",
            borderRadius: 10,
            cornerShape: "round",
            // The same material as the panel: the same translucent fill, the same
            // rim, and the same SMALL radius of blur — the card floats in this
            // portal (no opacity group, nobody's parent), so its backdrop-filter
            // samples the page exactly like the curtain's.
            background: P.glassOn ? P.glassBg : P.panelBg,
            backdropFilter: P.glassOn ? P.panelBlur : undefined,
            WebkitBackdropFilter: P.glassOn ? P.panelBlur : undefined,
            color: P.text,
            border: "1px solid " + P.panelBorder,
            // An inset accent bar on the reading side says "this card belongs to that
            // row" without a second border: a shadow cannot move the box, and it
            // respects the corner radius. It stays while the card is pinned — that is
            // when the link matters most.
            boxShadow: "inset 2px 0 0 " + P.accent
              + (P.glassOn ? ", " + rimInset() + ", 0 8px 24px rgba(0,0,0,0.28)" : ", 0 8px 24px rgba(0,0,0,0.28)"),
            // above the panel and the curtain — it is a sibling of both in this
            // portal, and both sit below it in the layer band we claim
            zIndex: Z_HOVER + (opts.pinned ? 1 : 0),
            // a fading card is inert: it must not swallow the click that dismissed it.
            // While it is up the card IS clickable — it carries the pin, and the pointer
            // has to be able to get there from the row.
            pointerEvents: opts.closing ? "none" : "auto",
            userSelect: opts.pinned ? "text" : "none"
          },
          children: kids
        }, opts.pinned ? "pinned-card" : "hover-card");
      };

      // The pinned card is FROZEN where it was put: scrolling the outline leaves it alone,
      // and it only leaves the screen through the same fade the hover card uses.
      var pinnedVisible = !!(pinnedCard && open);
      var pinnedEl = pinnedVisible
        ? renderPreviewCard(pinnedCard, { pinned: true, closing: pinnedClosing, palette: C })
        : null;
      var hoverEl = null;
      if (hoverCard && open) hoverEl = renderPreviewCard(hoverCard, { pinned: false, closing: hoverClosing, palette: C });

      // ---- the row menu ---------------------------------------------------------
      // Small, fixed-position, keyboard-reachable: ↑/↓ move, Enter runs, Esc closes.
      var rowMenuEl = null;
      if (rowMenu && open) {
        var menuW = 208;
        var menuLeft;
        var menuTop;
        // NOTE: the height (and therefore the clamped top) can only be known once
        // the item list exists — computing it above the list dereferenced a hoisted
        // `var` and threw on every open.
        // Two sources open this menu: an outline row and a time row (the group
        // header). A time row has no preview to pin and no single heading to copy,
        // so those two entries are absent there; everything else is identical.
        var menuIsGroup = !!(rowMenu.info && rowMenu.info.kind === "group");
        var menuCanCopySection = menuIsGroup
          ? !!(rowMenu.info && rowMenu.info.canCopy)
          : !!(rowMenu.info && rowMenu.info.hasKids);
        var menuItems = [
          {
            id: "goto",
            label: T("menu.goto"),
            run: function () {
              var key = rowMenu.key;
              var idx = rowMenu.idx;
              closeRowMenu();
              jump(key, idx === undefined ? 0 : idx);
            }
          },
          {
            id: "mark",
            label: isMarked(rowMenu.key, rowMenu.idx) ? T("menu.unmark") : T("menu.mark"),
            run: function () {
              toggleMark(rowMenu.key, rowMenu.idx, rowMenu.info && rowMenu.info.title,
                menuIsGroup ? 0 : (rowMenu.info && rowMenu.info.level));
              closeRowMenu();
            }
          },
          { id: "sep1" },
          menuIsGroup ? null : {
            id: "copyTitle",
            label: copiedId === "copyTitle" ? T("menu.copied") : T("menu.copyTitle"),
            run: function () {
              copyText((rowMenu.info && rowMenu.info.title) || "");
              flashCopied("copyTitle");
            }
          },
          // only when there really is an outline below it, so the entry never
          // copies the same text the entry above it already copies
          menuCanCopySection ? {
            id: "copySection",
            label: copiedId === "copySection" ? T("menu.copied") : T("menu.copySection"),
            run: function () {
              var info = rowMenu.info;
              copyText(info && typeof info.mdOf === "function" ? info.mdOf() : ((info && info.title) || ""));
              flashCopied("copySection");
            }
          } : null,
          { id: "sep2" },
          menuIsGroup ? null : {
            id: "pin",
            label: isPinned(rowMenu.key) ? T("menu.unpin") : T("menu.pin"),
            run: function () {
              if (isPinned(rowMenu.key)) unpinCard();
              else pinFromCard({
                title: rowMenu.info.title,
                sub: rowMenu.info.sub,
                preview: rowMenu.info.preview,
                meta: rowMenu.info.meta,
                ghost: rowMenu.info.ghost,
                key: rowMenu.key,
                // pin it where its ROW is, not where the right-click landed
                top: rowMenu.rowTop !== undefined ? rowMenu.rowTop : rowMenu.y,
                left: rowMenu.rowLeft !== undefined ? rowMenu.rowLeft : rowMenu.x,
                right: rowMenu.rowRight !== undefined ? rowMenu.rowRight : rowMenu.x
              }, { fresh: true });
              closeRowMenu();
            }
          },
          {
            id: "end",
            label: T("menu.end"),
            run: function () {
              var key = rowMenu.key;
              var idx = rowMenu.idx;
              closeRowMenu();
              if (typeof endJumpRow === "function") endJumpRow(key, idx === undefined ? 0 : idx);
            }
          }
        ].filter(function (it, i, arr) {
          // drop the entries this source does not offer, then collapse the
          // separators that ended up adjacent or at either end
          if (!it) return false;
          if (it.id.indexOf("sep") !== 0) return true;
          var prev = null;
          for (var p = i - 1; p >= 0; p--) { if (arr[p]) { prev = arr[p]; break; } }
          var next = null;
          for (var q = i + 1; q < arr.length; q++) { if (arr[q]) { next = arr[q]; break; } }
          if (!prev || !next) return false;
          if (prev.id.indexOf("sep") === 0) return false;
          return true;
        });
        // now that the list exists: keep the menu inside the viewport
        var menuH = 12 + menuItems.length * 30;
        menuLeft = Math.max(8, Math.min(rowMenu.x, window.innerWidth - menuW - 8));
        menuTop = Math.max(8, Math.min(rowMenu.y, window.innerHeight - menuH - 8));
        rowMenuEl = react_jsx_runtime.jsx("div", {
          "data-dqt-menu": "on",
          className: "dqt-rowmenu" + (menuClosing ? " dqt-rowmenu-closing" : ""),
          role: "menu",
          style: {
            position: "fixed",
            top: menuTop,
            left: menuLeft,
            width: menuW,
            padding: 4,
            borderRadius: 8,
            background: C.panelBg,
            color: C.text,
            border: "1px solid " + C.panelBorder,
            boxShadow: "0 10px 28px rgba(0,0,0,0.32)",
            zIndex: Z_HOVER + 2,
            // a fading menu must not swallow the click that dismissed it
            pointerEvents: menuClosing ? "none" : "auto"
          },
          children: menuItems.map(function (item) {
            if (item.id.indexOf("sep") === 0) {
              return react_jsx_runtime.jsx("div", {
                "data-dqt-menu-sep": "1",
                style: { height: 1, background: C.panelBorder, margin: "4px 6px", opacity: 0.7 }
              }, "menu-" + item.id);
            }
            return react_jsx_runtime.jsx("button", {
              role: "menuitem",
              "data-dqt-menu-item": item.id,
              onClick: function (e) { e.preventDefault(); e.stopPropagation(); item.run(); },
              style: {
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "6px 8px",
                border: "none",
                borderRadius: 6,
                background: "transparent",
                color: C.text,
                cursor: "pointer",
                fontSize: 12,
                lineHeight: "18px"
              },
              children: item.label
            }, "menu-" + item.id);
          })
        }, "row-menu");
      }

      // ---- the curtain shell ---------------------------------------------------
      // TWO boxes: an outer clip box that sits at the anchor line with the curtain's
      // own size, and the curtain inside it, which flies down from above that line
      // (translateY -100% -> 0) and back up on the way out. The clip is what makes it
      // emerge from under the view tabs — like the docked panel emerging from behind
      // the sidebar — so the surface is never seen above the line it hangs from.
      // The outer box never unmounts: while the curtain is down it is a zero-size,
      // non-clipping pass-through, so the panel (and the whole list DOM) is never
      // moved or rebuilt when the curtain opens or closes.
      // How far the clip box extends BELOW the curtain: that is where the curtain's
      // bottom shadow lives (the clip would otherwise cut it off).
      var SHEET_SHADOW_ROOM = 24;
      var sheetUp = sheetOpen && chatViewActive;
      // The curtain's resize edge: a 10px strip along its bottom, with the pill
      // that says "this can be pulled". Only rendered while the curtain is up.
      var sheetGripEl = react_jsx_runtime.jsx("div", {
        "data-dqt-sheet-grip": "1",
        onPointerDown: sheetResizeStart,
        onPointerMove: sheetResizeMove,
        onPointerUp: sheetResizeEnd,
        onPointerCancel: sheetResizeEnd,
        title: T("sheet.resize"),
        style: {
          flex: "none", height: 10, width: "100%", cursor: "row-resize",
          touchAction: "none", display: "flex", alignItems: "center",
          justifyContent: "center", background: "transparent"
        },
        children: react_jsx_runtime.jsx("span", {
          style: {
            display: "block", width: 42, height: 4, borderRadius: 999,
            cornerShape: "round",
            // the one decorative spot that follows the theme colour: the grip is
            // the curtain's own control, and a neutral grey pill read as disabled
            background: C.accent, opacity: 0.35
          }
        })
      });
      var sheetShellEl = react_jsx_runtime.jsx("div", {
        key: "sheet-shell",
        className: "dqt-sheet-clip",
        "data-sheet-shell": sheetUp ? "on" : undefined,
        style: sheetUp ? {
          position: "fixed",
          // hangs from just below the 对话/轨迹/上下文 strip
          top: sheetTopPx,
          left: viewport ? sheetInset(viewport.left) : 0,
          width: viewport ? Math.max(320, window.innerWidth - sheetInset(viewport.left) - sheetInset(viewport.right)) : "100%",
          // a curtain over the conversation, not the whole screen: the composer and
          // the newest message stay reachable below it. The height is measured from
          // the conversation box (not from the curtain's own top) so hanging it below
          // the tabs does not push its bottom edge down over the composer. The clip
          // then grows by the shadow room below the curtain itself.
          height: viewport
            ? Math.max(240, Math.min(760, (viewport.height - Math.max(0, sheetTopPx - viewport.top)) * 0.82)) + SHEET_SHADOW_ROOM
            : "calc(70vh + " + SHEET_SHADOW_ROOM + "px)",
          overflow: "hidden",
          zIndex: Z_SHEET
        } : {
          // Nothing while it is down — and in particular no border: a 1px border on a
          // zero-size box is still a 2px border box, and with the wrapper's overflow
          // visible that added 2px to the DOCUMENT's scrollable overflow. That raised a
          // page scrollbar while the curtain was down, so opening it dropped the
          // scrollbar and widened the whole app by ~8px — which is exactly the small
          // rightward shift of the conversation the reader saw. A fixed, zero-size,
          // borderless box contributes nothing, and the fixed-positioned docked panel
          // inside still resolves against the viewport and is not clipped by it.
          //
          // It DOES have to carry the panel's own layer though: a fixed-position
          // element creates a stacking context even at `z-index: auto`, so with the
          // shell at auto the docked panel inside it could never paint at its own
          // z-index — it sat below every positive-z-index element of the app. The
          // transcript width grips (z 8, a 40px full-height column just outside the
          // text column) won the hit test INSIDE the open panel: the cursor turned
          // into col-resize over the outline and a press there resized the
          // conversation instead of using the panel. Probed in a real browser with
          // elementFromPoint plus a temporary marker of the same z-index:
          //   shell auto -> at the grip's own column the hit was the grip
          //   shell 14   -> the hit is the outline row, and a 13 marker no longer
          //                 covers the panel while a 15 marker still does
          zIndex: Z_PANEL,
          position: "fixed",
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          overflow: "visible"
        },
        // the panel's blur twin rides here, as a sibling of the curtain: the only
        // depth in this subtree where a backdrop-filter has been seen to work
        children: [panelGlassTwinEl, react_jsx_runtime.jsx("div", {
          ref: sheetRef,
          className: sheetUp ? "dqt-sheet dqt-sheet-open" : "dqt-sheet-idle",
          "data-sheet": sheetUp ? "on" : undefined,
          style: {
            width: sheetUp ? "100%" : 0,
            // the bottom leaves the shadow room the clip box grew by; the fraction
            // is the reader's own height (dragged from the bottom edge, remembered)
            height: sheetUp
              ? "calc((100% - " + SHEET_SHADOW_ROOM + "px) * " + (sheetDragFrac === null ? prefs.sheetHeight : sheetDragFrac) + ")"
              : 0,
            // border-box so the 1px edges stay INSIDE the measured height: with the
            // old content-box the bottom pair sat below it and the clip cut them
            // away, which is why the bottom edge had no visible line
            boxSizing: "border-box",
            // the landing sag stretches the box DOWNWARD only, so its top edge never
            // leaves the clip it hangs from (see the dqt-sheet-in keyframes: a
            // translated top edge opened a slit that showed the transcript unblurred)
            transformOrigin: "top center",
            display: "flex",
            flexDirection: "column",
            // The curtain is the transient surface (Windows' "Acrylic" case): the
            // live blur belongs here, where it is dismissed rather than lived in.
            // GATED ON sheetUp — this element is ALSO the docked panel's parent
            // while the curtain is away (height 0, yet still an ancestor), and a
            // backdrop-filter here promoted the whole subtree and dropped the
            // panel beneath the conversation. That was the real "panel disappears"
            // bug: the panel itself had no filter at all in that build.
            background: sheetUp ? C.sheetBg : "transparent",
            // L: a light/dark switch eases the material instead of snapping it
            transition: "background-color 0.25s ease",
            backdropFilter: sheetUp && C.glassOn ? C.sheetBlur : undefined,
            WebkitBackdropFilter: sheetUp && C.glassOn ? C.sheetBlur : undefined,
            color: C.text,
            border: "none",
            borderTop: sheetUp ? "1px solid " + C.panelBorder : "none",
            borderLeft: sheetUp ? "1px solid " + C.panelBorder : "none",
            borderRight: sheetUp ? "1px solid " + C.panelBorder : "none",
            borderBottom: sheetUp ? "1px solid " + C.sheetEdge : "none",
            // square where it meets the top edge, since the curtain hangs from there;
            // no dimming layer — the conversation below stays legible and usable.
            // The outer shadow is the bottom edge's own: it follows the rounded
            // bottom corners and stops before the vertical seams.
            borderRadius: "0 0 " + RADIUS_SHEET + "px " + RADIUS_SHEET + "px",
            // the drop shadow lifts the sheet off the conversation; the inset pair
            // is the rim that says "this is a surface, not a haze"
            boxShadow: sheetUp ? (rimInset() + ", " + C.sheetShadow) : "none",
            overflow: "hidden"
          },
          // inside the curtain the SHEET is the glass (it has no opacity of its own,
          // so its backdrop-filter samples the page): no second twin here.
          // The grip is the curtain's own bottom edge: drag it to set the height.
          // the docked panel is not BUILT at all when the reader chose the curtain only:
        // a parked, clipped box still costs a layer and a shadow twin, and there is no
        // way to open it once its edge pill is gone
        children: sheetOpen ? [panelEl, sheetGripEl] : (panelMode ? [panelShadowEl, panelEl] : [])
        })]
      });

      return react_dom.createPortal(
        react_jsx_runtime.jsx(ErrorBoundary, {
          // panelGlassTwinEl sits OUTSIDE the clipping wrapper on purpose: it is
          // the only place a backdrop-filter can sample the page without dragging
          // the docked panel under the conversation
          children: [panelGlassTwinEl, sheetShellEl, edgeEl, topHandleEl, pinnedEl, hoverEl, rowMenuEl]
        }),
        document.body
      );
    }

    // the "to the section's end" control that every jumpable row (outline entries
    // and group headers, docked and curtain alike) carries at its far right. It
    // stays hidden until the row is hovered — the row's own mouseenter/leave
    // reveal it — and the click is handled once, in the panel's capture phase,
    // so the row's jump-to-start can never fire alongside it.
    function renderEndBtn(C, key, idx, turn, small) {
      // These markers are not decoration: the row's hover handler looks for
      // [data-dqt-end] to reveal the control, and the panel's capture phase looks
      // for it to route the click to the end jump instead of the row's own
      // jump-to-start. They are deliberately NOT data-jump-key: that attribute
      // belongs to the rows themselves, and two kinds of element claiming it made
      // every "find the row" query ambiguous.
      // `small` = compact density: the tight rows are 16px tall and clip their
      // contents, so a 20px circle would have its backdrop cut top and bottom —
      // the control scales with the row it lives in.
      var size = small ? 16 : 20;
      var icon = small ? 10 : 12;
      var attrs = { "data-dqt-end": "1" };
      if (key) attrs["data-end-key"] = key;
      if (idx !== undefined && idx !== null) attrs["data-end-idx"] = String(idx);
      if (turn !== undefined && turn !== null) attrs["data-end-turn"] = String(turn);
      return react_jsx_runtime.jsx("button", Object.assign({
        type: "button",
        tabIndex: -1,
        title: T("row.end"),
        onMouseEnter: function (e) {
          e.currentTarget.style.background = C.hover;
          e.currentTarget.style.color = C.text;
        },
        onMouseLeave: function (e) {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = C.muted;
        },
        style: {
          position: "absolute",
          right: 4,
          top: "50%",
          transform: "translateY(-50%)",
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          border: "none",
          borderRadius: 999,
          cornerShape: "round",
          background: "transparent",
          color: C.muted,
          // hover-only: the row raises this to 1 and the transition fades it in
          // and out, so the control never appears or vanishes with a snap
          opacity: 0,
          cursor: "pointer",
          transition: "opacity 0.22s ease, background 0.18s ease, color 0.18s ease"
        },
        children: react_jsx_runtime.jsx("svg", {
          width: icon,
          height: icon,
          viewBox: "0 0 12 12",
          style: { display: "block" },
          children: react_jsx_runtime.jsx("path", {
            // an arrow down onto a floor line: "go to where this section stops"
            d: "M6 1.5V8M2.8 5.2 6 8.4l3.2-3.2M2 11h8",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.5,
            strokeLinecap: "round",
            strokeLinejoin: "round"
          })
        })
      }, attrs), "end-" + (key || "") + "-" + (idx !== undefined && idx !== null ? idx : turn));
    }

    function renderItem(n, depth, jump, C, uid, extra) {
      var hasChildren = !!(n.children && n.children.length);
      var path = extra && extra.paths ? extra.paths[headingId(n)] : null;
      // Wide (curtain) rows put the same information on ONE line: an H-level chip,
      // the title, and the section's opening text out to the right — the space the
      // docked panel does not have. The narrow panel keeps title-over-subtitle.
      var wide = !!(extra && extra.wide);
      var dense = !!(extra && extra.dense);
      var hoverInfo = {
        title: n.title,
        sub: n.sub || "",
        preview: n.preview || "",
        meta: [n.time, path ? path.path : ""].filter(Boolean).join("  ·  "),
        ghost: false,
        // what pinning and the row menu need to act on this very row
        key: n.key,
        idx: n.idx,
        level: n.level || 1,
        kind: "row",
        // "copy this section" is only offered when there IS a section below it:
        // for a heading with no sub-headings the entry would copy nothing but the
        // heading itself, which is what "copy heading" already does.
        hasKids: !!(n.children && n.children.length),
        // Built only if the reader actually picks "copy this section": walking a
        // subtree on every row of every render would be wasted work on a long log.
        mdOf: function () { return markdownOfNode(n).join("\n"); }
      };
      var rows;
      if (wide) {
        var context = n.preview || n.sub || "";
        rows = [react_jsx_runtime.jsx("div", {
          style: { display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 },
          children: [
            react_jsx_runtime.jsx("span", {
              style: { flex: "none", width: 22, fontSize: 11.5, fontWeight: 600, letterSpacing: 0.2, color: C.muted, opacity: 0.65 },
              children: "H" + n.level
            }, uid + "-lv"),
            react_jsx_runtime.jsx("span", {
              style: { flex: "0 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
              children: n.title
            }),
            // basis 0 + grow: the small text only ever takes the space the title
            // leaves over, so a long title is never squeezed by its own context
            context ? react_jsx_runtime.jsx("span", {
              style: {
                flex: "1 1 0",
                minWidth: 0,
                fontSize: 13,
                color: C.muted,
                opacity: 0.68,
                textAlign: "right",
                overflow: "hidden",
                textOverflow: "ellipsis"
              },
              children: context
            }) : null
          ]
        }, uid + "-l")];
      } else {
        rows = [
          react_jsx_runtime.jsx("div", {
            style: { display: "flex", alignItems: "center", gap: 2, minWidth: 0 },
            children: react_jsx_runtime.jsx("span", {
              style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
              children: n.title
            })
          }, uid + "-l")
        ];
        // Subtitle = the section's first sentence. This is what makes two headings
        // with the SAME text distinguishable without hovering ("which one is this?").
        if (n.sub) {
          rows.push(react_jsx_runtime.jsx("div", {
            style: {
              fontSize: dense ? 9.5 : 10,
              lineHeight: dense ? "11px" : "13px",
              color: C.muted,
              opacity: 0.75,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            },
            children: n.sub
          }, uid + "-s"));
        }
      }
      // the section's own "jump to its end" control, revealed while the row is
      // hovered; the reserved right padding keeps the title/subtitle/context
      // clear of it so nothing ever runs underneath the button
      rows.push(renderEndBtn(C, n.key, n.idx, undefined, dense && !wide));
      // The hover highlight is its own layer rather than the row's own background:
      // the row box runs to its right edge, which is exactly where the end control's
      // round backdrop appears, so the two boxes used to sit flush against each other
      // (and on a long row the highlight ran underneath the button). This layer stops
      // END_ZONE short of that edge, leaving a clear gap.
      // G: a hairline guide at this row's own indent, so H2/H3 read as children
      // without moving the text. Only rows below H1 carry one; the guide sits just
      // left of where the row's text starts.
      // The guide column depends on the LEVEL only. It must not share the text's
      // base inset: that inset differs for rows with children (2/4px) and without
      // (6/8px), which put rows of the same level 4px apart and made the lines
      // visibly ragged.
      var guideStep = wide ? 16 : 12;
      var guideOrigin = (wide ? 8 : 6) + MARK_INSET;
      if (n.level > 1) {
        rows.unshift(react_jsx_runtime.jsx("div", {
          "data-dqt-guide": "1",
          style: {
            position: "absolute",
            left: guideOrigin + (n.level - 2) * guideStep,
            top: 0,
            bottom: 0,
            width: 1,
            background: C.panelBorder,
            pointerEvents: "none",
            // the row leans in on hover; the guide column must not, or the line
            // visibly slides sideways every time the pointer crosses a row
            transition: "transform 0.15s ease"
          }
        }, uid + "-gd"));
      }
      // B: the bookmark. A ribbon, not a dot: a tab whose left edge is flush with
      // the row's left margin and whose right edge is cut inwards to a point — the
      // shape of a marker sticking out of the page, so it reads as "saved" rather
      // than as a bullet.
      //
      // ALWAYS RENDERED, faded by opacity: a layer that is created and destroyed pops
      // in and out, and saving a place is exactly the kind of small action that should
      // breathe (everything else in this panel fades).
      //
      // The colour is a concrete hex taken from the theme table, not a `var()`:
      // an SVG fill attribute silently rejects a var and paints black, and a colour
      // that has to be resolved by the compositor inside a clipped layer is one more
      // chance for that to happen again.
      var marked = !!(extra && extra.isMarked && extra.isMarked(n.key, n.idx));
      rows.unshift(react_jsx_runtime.jsx("div", {
        "data-dqt-mark": marked ? "1" : undefined,
        style: {
          position: "absolute",
          // Inside the row's own box on purpose: the row clips its content (it
          // needs `overflow: hidden` for the title's ellipsis), so a ribbon hung
          // outside it was cut down to a sliver. The row itself is pulled left
          // instead (see marginLeft below), which is what puts this at the panel
          // edge while still being painted by the row.
          left: 0,
          top: "50%",
          transform: "translateY(-50%)",
          width: MARK_W,
          height: 12,
          background: (extra && extra.markColor) || C.accent,
          // flat on the panel side, a concave point cut into the other side
          clipPath: "polygon(0 0, 100% 0, 70% 50%, 100% 100%, 0 100%)",
          WebkitClipPath: "polygon(0 0, 100% 0, 70% 50%, 100% 100%, 0 100%)",
          opacity: marked ? 1 : 0,
          transition: "opacity 0.24s ease",
          pointerEvents: "none"
        }
      }, uid + "-mk"));
      rows.unshift(react_jsx_runtime.jsx("div", {
        "data-dqt-hl": "1",
        style: {
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          right: END_ZONE,
          borderRadius: 6,
          background: "transparent",
          transition: "background 0.15s ease",
          pointerEvents: "none"
        }
      }, uid + "-hl"));
      return react_jsx_runtime.jsx(
        "div",
        {
          onClick: function () { jump(n.key, n.idx); },
          onMouseEnter: function (e) {
            var hl = e.currentTarget.querySelector("[data-dqt-hl]");
            if (hl) hl.style.background = C.hover;
            var b = e.currentTarget.querySelector("[data-dqt-end]");
            if (b) b.style.opacity = "1";
            // I: the row leans in by one pixel — enough to feel alive, small enough
            // that the text never looks like it jumped
            e.currentTarget.style.transform = "translateX(1px)";
            var gd = e.currentTarget.querySelector("[data-dqt-guide]");
            // the guide column takes the theme colour while its row is the one being
            // read: a hairline's worth of colour is enough to say "these belong here"
            if (gd) { gd.style.transform = "translateX(-1px)"; gd.style.background = C.accent; }
            if (extra && extra.hoverStart) extra.hoverStart(hoverInfo, e.currentTarget);
          },
          onMouseLeave: function (e) {
            var hl = e.currentTarget.querySelector("[data-dqt-hl]");
            if (hl) hl.style.background = "transparent";
            var b = e.currentTarget.querySelector("[data-dqt-end]");
            if (b) b.style.opacity = "0";
            e.currentTarget.style.transform = "translateX(0)";
            var gd2 = e.currentTarget.querySelector("[data-dqt-guide]");
            if (gd2) { gd2.style.transform = "translateX(0)"; gd2.style.background = C.panelBorder; }
            if (extra && extra.hoverEnd) extra.hoverEnd();
          },
          onContextMenu: function (e) {
            if (extra && extra.rowMenu) extra.rowMenu(e, hoverInfo, n.key, n.idx);
          },
          "data-jump-key": n.key,
          "data-jump-idx": n.idx !== undefined ? String(n.idx) : "0",
          // keyboard navigation walks the ORDER of these rows inside the list
          "data-nav-row": "1",
          style: {
            // no fixed height: a row grows by one line when it has a subtitle
            // (narrow layout) — in wide mode it is one line by construction
            display: "block",
            position: "relative",
            padding: dense ? (wide ? "1px 8px" : "0px 6px") : wide ? "4px 8px" : "2px 6px",
            paddingRight: END_ZONE,
            // the ribbon gutter is always reserved (see MARK_INSET): saving a row must
            // never move the text of that row, or of every other row after it
            paddingLeft: MARK_INSET + (hasChildren ? (wide ? 4 : 2) : (wide ? 8 : 6)) + (n.level - 1) * (wide ? 16 : 12),
            margin: dense ? "0 0" : "1px 0",
            // Reach back over the group box's left padding so the ribbon gutter sits
            // at the surface's edge. The group clips its contents, so this is as far
            // left as anything on a row can go — and the row is still inside the
            // group's box, so nothing is cut.
            marginLeft: -(wide ? 8 : 7),
            borderRadius: 6,
            cursor: "pointer",
            // I: a 1px nudge on hover (no reflow — transform only), plus the panel's
            // own background transition so a light/dark switch eases instead of snapping
            transition: "transform 0.15s ease, background-color 0.25s ease",
            fontSize: n.level <= 2 ? (wide ? 16.5 : 13) : (wide ? 15.5 : 12),
            color: n.level <= 2 ? C.text : C.muted,
            fontWeight: n.level <= 2 ? 600 : 400,
            lineHeight: dense ? (wide ? "23px" : "16px") : wide ? "26px" : "18px",
            whiteSpace: "nowrap",
            overflow: "hidden"
          },
          title: n.title,
          children: rows
        },
        uid + "-" + n.level + "-" + (n.key || "")
      );
    }

    function renderNodes(nodes, depth, jump, C, uid, extra) {
      var out = [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        out.push(renderItem(n, depth, jump, C, uid + "-" + i, extra));
        if (n.children && n.children.length) {
          out.push(react_jsx_runtime.jsx("div", { children: renderNodes(n.children, depth + 1, jump, C, uid + "-" + i, extra) }, uid + "-c-" + i));
        }
      }
      return out;
    }

    // ---- search results view ----
    // While a query is present the list shows every matched heading/message
    // (grouped per message, with an occurrence count) instead of the outline, so
    // search is "see them all, then jump" rather than stepping blindly.
    function hitSpans(text, q, fuzzy) {
      var parts = highlightParts(text, q, fuzzy);
      return parts.map(function (p, i) {
        return p.hit
          ? react_jsx_runtime.jsx("span", {
            style: { background: "rgba(255,196,0,0.32)", borderRadius: 2, color: "inherit" },
            children: p.text
          }, "hp" + i)
          : p.text;
      });
    }

    function renderResultRow(r, i, q, C, onRow, isActive, extra) {
      var fuzzy = !!(extra && extra.fuzzy);
      // the curtain's rows are wide: title, snippet and meta share ONE line (title
      // left, context middle-right, meta far right) instead of stacking three
      // half-empty lines. The docked panel keeps the stacked form.
      var wide = !!(extra && extra.wide);
      var meta = [];
      if (r.ghost) meta.push(T("turn.unloaded"));
      if (r.failed) meta.push(T("turn.failed"));
      if (r.time) meta.push(r.time);
      if (r.path) meta.push(r.path);
      if (r.count > 1) meta.push("×" + r.count);
      var children;
      if (wide) {
        children = [
          react_jsx_runtime.jsx("span", {
            style: {
              flex: "0 1 auto",
              minWidth: 0,
              fontSize: 15.5,
              fontWeight: r.level > 0 && r.level <= 2 ? 600 : 400,
              color: r.level > 0 ? C.text : C.muted,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            },
            children: hitSpans(r.title, q, fuzzy)
          }, "t" + i),
          r.snippet ? react_jsx_runtime.jsx("span", {
            style: {
              flex: "1 1 0",
              minWidth: 0,
              fontSize: 13,
              color: C.muted,
              opacity: 0.85,
              textAlign: "right",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            },
            children: hitSpans(r.snippet, q, fuzzy)
          }, "s" + i) : null,
          meta.length ? react_jsx_runtime.jsx("span", {
            style: { flex: "none", fontSize: 12, color: C.muted, opacity: 0.7, whiteSpace: "nowrap" },
            children: meta.join("  ·  ")
          }, "m" + i) : null
        ];
      } else {
        children = [
          react_jsx_runtime.jsx("div", {
            style: {
              fontSize: 12,
              fontWeight: r.level > 0 && r.level <= 2 ? 600 : 400,
              color: r.level > 0 ? C.text : C.muted,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            },
            children: hitSpans(r.title, q, fuzzy)
          }, "t" + i)
        ];
        if (r.snippet) {
          children.push(react_jsx_runtime.jsx("div", {
            style: {
              fontSize: 11,
              color: C.muted,
              marginTop: 1,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            },
            children: hitSpans(r.snippet, q, fuzzy)
          }, "s" + i));
        }
        if (meta.length) {
          children.push(react_jsx_runtime.jsx("div", {
            style: { fontSize: 10, color: C.muted, opacity: 0.8, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
            children: meta.join("  ·  ")
          }, "m" + i));
        }
      }
      return react_jsx_runtime.jsx("div", {
        // clicking a row makes that hit the CURRENT one: it highlights the
        // keyword in the conversation and scrolls there, exactly like Enter
        // stepping — a row that only scrolled (no highlight) was the old bug
        onClick: function () { onRow(i); },
        onMouseEnter: function (e) {
          e.currentTarget.style.background = C.hover;
          if (extra && extra.hoverStart) {
            extra.hoverStart({
              title: r.title,
              sub: r.snippet || "",
              preview: r.snippet || "",
              meta: meta.join("  ·  "),
              ghost: !!r.ghost
            }, e.currentTarget);
          }
        },
        onMouseLeave: function (e) {
          e.currentTarget.style.background = isActive ? C.chip : "transparent";
          if (extra && extra.hoverEnd) extra.hoverEnd();
        },
        "data-result-idx": i,
        "data-nav-row": "1",
        title: r.path || r.title,
        style: {
          padding: wide ? "6px 10px" : "4px 6px",
          margin: "1px 0",
          borderRadius: 6,
          cursor: "pointer",
          minWidth: 0,
          // wide: one line, three parts — level chip / title, context, meta
          display: wide ? "flex" : "block",
          alignItems: wide ? "baseline" : undefined,
          gap: wide ? 10 : undefined,
          background: isActive ? C.chip : "transparent",
          transition: "background 0.15s ease"
        },
        children: children
      }, "res-" + i);
    }

    function renderResults(rows, q, C, onRow, activeRow, extra) {
      if (!rows || rows.length === 0) {
        return react_jsx_runtime.jsx("div", {
          style: { padding: "12px 8px", fontSize: 12, color: C.muted, textAlign: "center" },
          children: T("search.empty")
        }, "empty");
      }
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        out.push(renderResultRow(rows[i], i, q, C, onRow, i === activeRow, extra));
      }
      return out;
    }

    // cross-session list: the HOST's index over the other sessions. One row per hit —
    // the hit session's title, the host's bounded snippet, and the scope note — and
    // clicking a row hands that session to openCrossHit. No hover card here: the
    // panel has no section text for a session it has not loaded.
    function renderCrossResults(cross, q, C, titleOf, onOpen) {
      var line = function (text, key, color, size) {
        return react_jsx_runtime.jsx("div", {
          style: {
            padding: "10px 8px",
            fontSize: size || 12,
            color: color || C.muted,
            textAlign: "center",
            lineHeight: 1.5,
            overflowWrap: "anywhere"
          },
          children: text
        }, key);
      };
      var out = [
        react_jsx_runtime.jsx("div", {
          key: "cross-note",
          style: { padding: "2px 8px 6px", fontSize: 10, color: C.muted, opacity: 0.8, lineHeight: 1.45 },
          children: T("search.cross.note")
        })
      ];
      if (cross.phase === "loading") {
        out.push(line(T("search.cross.loading"), "cross-loading"));
        return out;
      }
      if (cross.phase === "error") {
        out.push(line(T("search.cross.error") + cross.error, "cross-error", C.error || C.muted));
        return out;
      }
      if (!cross.rows || cross.rows.length === 0) {
        out.push(line(T("search.cross.empty"), "cross-empty"));
        if (cross.hidden > 0) {
          out.push(line(Tp("search.cross.hidden", { n: cross.hidden }), "cross-hidden", C.muted, 10));
        }
        return out;
      }
      var rows = cross.rows;
      var open = function (i) { onOpen(rows[i].sessionId); };
      for (var i = 0; i < rows.length; i++) {
        out.push(renderResultRow({
          title: titleOf(rows[i].sessionId),
          snippet: rows[i].snippet,
          level: 0,
          path: "",
          time: "",
          count: 1
        }, i, q, C, open, false, null));
      }
      if (cross.more) {
        out.push(react_jsx_runtime.jsx("div", {
          key: "cross-more",
          style: { padding: "8px 8px 2px", fontSize: 10, color: C.muted, opacity: 0.8, textAlign: "center" },
          children: T("search.cross.more")
        }));
      }
      // Hits the panel refuses to offer (archived / unlisted / subagent) are counted,
      // not silently dropped: "why is my hit missing" must have an answer on screen.
      if (cross.hidden > 0) {
        out.push(line(Tp("search.cross.hidden", { n: cross.hidden }), "cross-hidden", C.muted, 10));
      }
      return out;
    }

    // a group's header (the time row): clicking it jumps to the TOP OF THE
    // MODEL'S REPLY for that turn — the first assistant step — which also makes
    // heading-less turns jumpable, since they only have this row.
    // Implemented as a function (not an inline closure in a loop) so each
    // header captures its own (g, gi) — the var-in-loop closure bug would
    // otherwise make every header jump to the last group.
    function renderGroupHeader(g, gi, jump, C, isActive, extra) {
      // questions-only view and the wide curtain both give the header more room: it
      // grows (11px -> 14px, 18px -> 24px) and its prompt stops being a footnote
      // (0.75 -> 0.92 opacity on the body colour). The current-turn box is untouched
      // either way, and every header in a given view still shares ONE style.
      var big = !!(extra && (extra.questionsOnly || extra.wide));
      var wideBand = !!(extra && extra.wide && !extra.questionsOnly);
      // compact density: the same one-line header, a couple of notches tighter
      var dense = !!(extra && extra.dense);
      // a turn that ended in a failure has no reply to land on: its terminal row IS
      // the interesting position, so the header lands there (and says so in the tip)
      var replyKey = (g.msgs && g.msgs.length > 0) ? g.msgs[0].key : (g.failure ? g.failure.key : "");
      var jumpToTurn = function (e) {
        e.stopPropagation();
        // prefer the model's reply; fall back to the user message, then to the
        // turn's first heading, so the row always does something useful
        if (replyKey && findRow(replyKey)) { jump(replyKey); return; }
        if (g.userKey && findRow(g.userKey)) { jump(g.userKey); return; }
        if (g.headings.length > 0) jump(g.headings[0].key, g.headings[0].idx);
      };
      // the group's own "jump to its end": the turn's last row (the failure row for
      // a failed turn, else the last reply). Revealed while the header is hovered.
      var lastKey = (g.msgs && g.msgs.length > 0) ? g.msgs[g.msgs.length - 1].key
        : (g.failure ? g.failure.key : "");
      return react_jsx_runtime.jsx("div", {
        // the day strip above the list reads these two attributes on scroll: the
        // label that has scrolled past the top edge is the one it shows
        "data-dqt-grouplabel": "1",
        "data-dqt-day": g.time !== undefined ? String(fmtStampOf(g.time)) : "",
        onMouseEnter: function (e) {
          var b = e.currentTarget.querySelector("[data-dqt-end]");
          if (b) b.style.opacity = "1";
        },
        onMouseLeave: function (e) {
          var b = e.currentTarget.querySelector("[data-dqt-end]");
          if (b) b.style.opacity = "0";
        },
        // The time row takes the same menu as an outline row, minus the two entries
        // that need a single preview card / single heading (pin, copy heading).
        // "Copy this section" here means every heading under this turn.
        onContextMenu: function (e) {
          if (!extra || !extra.rowMenu) return;
          var anchorKey = replyKey || g.userKey || "";
          extra.rowMenu(e, {
            title: (g.time ? String(g.time) : "") + (g.userText ? "  ·  " + g.userText : ""),
            sub: "",
            preview: "",
            meta: "",
            ghost: false,
            key: anchorKey,
            idx: 0,
            level: 0,
            kind: "group",
            canCopy: !!(g.headings && g.headings.length),
            mdOf: function () { return markdownOfGroup(g); }
          }, anchorKey, 0);
        },
        style: {
          // ONE row geometry for every group header, whether or not the turn has
          // headings: same box, same 18px rhythm, same left inset, so the time
          // column of a heading-less turn lines up with all the others. Only the
          // type emphasis differs (weight + colour, see the label below).
          padding: dense ? (big ? (wideBand ? "1px 4px 2px" : "0px 4px 1px") : "0px 4px 1px")
            : big ? (wideBand ? "3px 4px 4px" : "2px 4px 3px") : "1px 4px 2px",
          // the label is capped by this, not by a maxWidth guess: the row reserves the
          // end control's zone, so a long prompt's hover box ends END_ZONE from the row
          // edge — a real gap before the button's round backdrop, which sits 24px in.
          // (With `max-width: calc(100% - 32px)` the percentage resolved somewhere else
          // and a forced-long header still came within 2px of the circle.)
          paddingRight: END_ZONE,
          height: dense ? (big ? (wideBand ? 21 : 19) : 15) : big ? (wideBand ? 24 : 22) : 18,
          display: "flex",
          alignItems: "center",
          minWidth: 0,
          // NOT sticky since the surface became translucent (0.10.0): a label that
          // has to occlude the rows scrolling under it needs an opaque fill, and an
          // opaque fill on a see-through panel is exactly the horizontal band that
          // reads as a cut. Letting the label scroll away keeps ONE transparency
          // across the whole list; the current date moved into the title bar (which
          // is chrome, and therefore legitimately solid).
          // The "current group" tint still rides on its own layer inside the row,
          // which can FADE (a background-image gradient cannot be transitioned).
          // RELATIVE, not static: that tint layer is `position:absolute; inset:0`,
          // so it needs this row as its containing block. As a static row the tint
          // resolved against the panel itself and washed the whole list in the
          // accent colour for a frame (then the active group settled and it went).
          position: "relative",
          background: "transparent"
        },
        children: [
          react_jsx_runtime.jsx("div", {
            style: {
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              background: C.groupTint,
              opacity: isActive ? 1 : 0,
              transition: "opacity 0.4s ease",
              pointerEvents: "none"
            }
          }, "g-h-tint-" + gi),
          react_jsx_runtime.jsx("span", {
          onClick: jumpToTurn,
          title: (g.msgs && g.msgs.length > 0) ? T("turn.jumpReply") : (g.failure ? T("turn.jumpFailed") : T("turn.jumpTurn")),
          "data-nav-row": "1",
          onMouseEnter: function (e) { e.currentTarget.style.background = C.hover; },
          onMouseLeave: function (e) { e.currentTarget.style.background = "transparent"; },
          style: {
            // ONE style for every group header, heading-less turns included: a turn
            // whose reply has no markdown headings is not a different kind of entry,
            // it is simply a group with no rows under its header, and it must line up
            // with the rest of the list (same size, weight, colour, opacity). The only
            // thing that marks a group is the shared "current group" tint, which lives
            // on the group box — never on the label.
            fontSize: big ? (wideBand ? 14 : 12.5) : 11,
            fontWeight: 400,
            // Compact density fixes the header's HEIGHT, so the label's line box
            // must fit inside it: the inherited line-height left the label taller
            // than its own row, and every background riding on it (the current
            // group's tint, the hover grey, the keyboard cursor) was cut to the
            // shorter band. Comfortable density keeps the inherited rhythm.
            lineHeight: dense ? (big ? (wideBand ? "17px" : "14px") : "13px") : undefined,
            color: big ? C.text : C.muted,
            cursor: "pointer",
            padding: big ? "1px 5px" : "1px 5px",
            borderRadius: 4,
            background: "transparent",
            transition: "background 0.15s ease",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            minWidth: 0,
            // the row's paddingRight already reserves the end control's zone, so the
            // label simply fills what is left: its hover box can never reach the circle
            maxWidth: "100%",
            overflow: "hidden"
          },
          children: [
            react_jsx_runtime.jsx("span", { style: { fontWeight: 600, flex: "none" }, children: g.time || " " }),
            g.userText ? react_jsx_runtime.jsx("span", {
              style: {
                fontWeight: 400,
                opacity: big ? 0.92 : 0.75,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0
              },
              children: g.userText
            }) : null
          ]
        }),
          renderEndBtn(C, lastKey, undefined, g.turn, dense && !wideBand)
        ]
      }, "g-h-" + gi);
    }

    // A turn the paged event window has not loaded yet: the host outline still
    // names it (number + bounded previews), so the outline covers the whole
    // session. Clicking pages that turn in through the session's jump loader.
    // What an unloaded group shows: the badge, the prompt, and the host's own response
    // preview. That preview is budgeted by the host at up to THREE rail-card lines, so it
    // is rendered at three lines and legibly — clamped to two at 0.65 opacity it read as
    // "there is nothing here but my own question", which is exactly what the reader
    // reported.
    function ghostBody(C, g) {
      var out = [
        react_jsx_runtime.jsx("div", {
          style: { display: "flex", alignItems: "center", gap: 5, minWidth: 0 },
          children: [
            react_jsx_runtime.jsx("span", {
              style: { fontSize: 10, fontWeight: 600, flex: "none", color: C.muted, opacity: 0.8, border: "1px solid " + C.panelBorder, borderRadius: 4, padding: "0 4px" },
              children: T("turn.unloaded")
            }),
            react_jsx_runtime.jsx("span", {
              style: { fontSize: 11, color: C.muted, fontWeight: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 },
              children: g.userText || "#" + g.turn
            })
          ]
        })
      ];
      if (g.preview) {
        out.push(react_jsx_runtime.jsx("div", {
          style: { fontSize: 10.5, lineHeight: "14px", color: C.muted, opacity: 0.8, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" },
          children: g.preview
        }));
      }
      return out;
    }
    function renderGhostGroup(g, gi, C, extra) {
      extra = extra || {};
      var children = ghostBody(C, g);
      return react_jsx_runtime.jsx("div", {
        onClick: function () { extra.onOpenTurn(g.turn, g.seq); },
        onMouseEnter: function (e) {
          e.currentTarget.style.background = C.hover;
          e.currentTarget.style.opacity = "1";
          extra.hoverStart({ title: g.userText || "#" + g.turn, sub: "", preview: g.preview || "", meta: T("turn.unloaded"), ghost: true }, e.currentTarget);
        },
        onMouseLeave: function (e) {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.opacity = "0.85";
          extra.hoverEnd();
        },
        "data-group-idx": gi,
        "data-ghost-turn": g.turn,
        "data-nav-row": "1",
        title: T("turn.loadTip"),
        style: {
          padding: extra.dense ? "1px 6px" : "3px 6px",
          margin: extra.dense ? "0 0" : "1px 0",
          borderRadius: 6,
          cursor: "pointer",
          minWidth: 0,
          opacity: 0.85,
          transition: "background 0.15s ease, opacity 0.15s ease"
        },
        children: children
      }, "g-ghost-" + gi);
    }

    // A turn that ended in a terminal failure (the host's `turn-error` row): the
    // outline lists it as a normal turn and adds this row, so a turn whose request
    // never came back reads as "请求失败 · <provider message>" instead of "未加载"
    // and never silently disappears from the outline.
    function renderFailureRow(g, gi, jump, C, extra) {
      var f = g.failure;
      var dense = !!(extra && extra.dense);
      var message = f.message || f.code || "";
      var open = function (e) {
        e.stopPropagation();
        if (findRow(f.key)) jump(f.key);
        else if (g.userKey && findRow(g.userKey)) jump(g.userKey);
      };
      return react_jsx_runtime.jsx("div", {
        onClick: open,
        title: message || T("turn.failed"),
        "data-turn-failure": g.turn === null || g.turn === undefined ? String(gi) : String(g.turn),
        style: {
          display: "flex",
          alignItems: "center",
          gap: 5,
          minWidth: 0,
          padding: dense ? "0px 6px" : "1px 6px",
          margin: dense ? "0 0" : "1px 0",
          borderRadius: 6,
          cursor: "pointer",
          transition: "background 0.15s ease"
        },
        onMouseEnter: function (e) { e.currentTarget.style.background = C.hover; },
        onMouseLeave: function (e) { e.currentTarget.style.background = "transparent"; },
        children: [
          react_jsx_runtime.jsx("span", {
            style: { fontSize: 10, fontWeight: 600, flex: "none", color: C.error, border: "1px solid " + C.error, borderRadius: 4, padding: "0 4px" },
            children: T("turn.failed")
          }),
          message ? react_jsx_runtime.jsx("span", {
            style: {
              fontSize: 11,
              color: C.muted,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              minWidth: 0
            },
            children: message
          }) : null
        ]
      }, "g-fail-" + gi);
    }

    // render each conversation turn as its own block: solid divider + time header
    // offset = global group index of the first rendered group (stable React keys)
    // activeIdx = array of groups being read (full opacity); others are dimmed
    function renderGroups(groups, trees, jump, C, offset, activeIdx, extra) {
      extra = extra || {};
      var base = offset || 0;
      var dense = !!extra.dense;
      var activeSet = {};
      if (Array.isArray(activeIdx)) {
        for (var a = 0; a < activeIdx.length; a++) activeSet[activeIdx[a]] = true;
      }
      var out = [];
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i];
        var gi = base + i;
        var isActive = !!activeSet[gi];
        var rows = g.ghost ? [] : trees[i];
        // The divider between two groups stays OUTSIDE the highlight box: inside it
        // would draw a rule straight across the tinted block.
        out.push(react_jsx_runtime.jsx("div", {
          style: { borderTop: "1px solid " + C.panelBorder, margin: dense ? "3px 2px 1px" : "7px 2px 3px", height: 0 }
        }, "g-sep-" + gi));
        var items = [];
        if (g.ghost) {
          items.push(renderGhostGroup(g, gi, C, extra));
        } else {
          // every group gets the SAME header, whether or not this turn produced any
          // markdown headings — a heading-less turn is just a group with no rows, not
          // a second kind of entry (`rows` only decides what gets listed below it)
          items.push(renderGroupHeader(g, gi, jump, C, isActive, extra));
          // questions-only reading: the header IS the content, so its rows are left out
          // entirely (the header itself grows and brightens for that job)
          if (!extra.questionsOnly) items.push(renderNodes(rows, 0, jump, C, "g" + gi, extra));
          // the failure is the turn's LAST event, so its row sits under the rows
          if (g.failure) items.push(renderFailureRow(g, gi, jump, C, extra));
        }
        // The group being read stays at full opacity and every other group is dimmed
        // to 0.85 — enough to mark the reading position without turning the list grey
        // (0.6 did, and multiplied by the panel's own idle transparency it made the
        // outline barely readable). The current group ALSO gets the closed tinted box
        // below (fill + outline + accent bar), which stays visible on top of any
        // panel transparency and never looks cut off on the right.
        var dim = !isActive && !g.ghost;
        out.push(react_jsx_runtime.jsx("div", {
          "data-group-idx": gi,
          "data-active-group": isActive ? "on" : "off",
          style: {
            opacity: dim ? 0.85 : 1,
            // the box fades in AND out: colour transitions only, and the left accent
            // keeps its 3px width in both states so activating a group never reflows
            // (a width change would shift every row by 2px)
            transition: "opacity 0.4s ease, background-color 0.4s ease, border-color 0.4s ease",
            backgroundColor: isActive ? C.groupTint : "transparent",
            borderTop: "1px solid " + (isActive ? C.groupEdgeSoft : "transparent"),
            borderRight: "1px solid " + (isActive ? C.groupEdgeSoft : "transparent"),
            borderBottom: "1px solid " + (isActive ? C.groupEdgeSoft : "transparent"),
            // The accent bar is a LAYER, not a border: it needs to be a gradient and
            // to fade with the rest of the box. It cannot sit in a transparent left
            // border, though — this box carries `content-visibility: auto`, which
            // implies `contain: paint`, and paint containment clips descendants to
            // the PADDING box (the bar was clipped away entirely). So the 3px the
            // border used to take is padding instead, and the bar lives inside it.
            // Same content position: 5px bar + 2px padding == 7px padding.
            paddingLeft: 7,
            borderRadius: 6,
            margin: dense ? "0 -5px" : "2px -5px",
            // Long-session virtualization: every offscreen group is skipped by the
            // renderer (no layout, no paint) until it nears the viewport, while its
            // DOM stays in place — so the row queries the follow, the keyboard
            // cursor, the hover card and the jump targets run against are untouched.
            // `auto` keeps each group's real height after its first render; the
            // estimate below is only what a never-seen group stands in with.
            // While a surface is ANIMATING the hold lifts the skip entirely:
            // a compositor-driven slide does not re-evaluate the skip state, so
            // an opening surface would otherwise stay blank until it lands.
            position: "relative",
            contentVisibility: extra && extra.virtHold ? "visible" : "auto",
            containIntrinsicSize: "auto " + (dense ? 80 : 96) + "px"
          },
          children: [
            // H: the accent bar, as a layer so it can be a gradient AND fade with the
            // rest of the box. It sits inside the 3px transparent left border, so the
            // row geometry is identical in both states.
            react_jsx_runtime.jsx("div", {
              key: "g-bar",
              style: {
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 5,
                background: "linear-gradient(to bottom, " + C.groupEdge + ", " + C.groupEdgeSoft + ")",
                opacity: isActive ? 1 : 0,
                transition: "opacity 0.4s ease",
                pointerEvents: "none"
              }
            })
          ].concat(items)
        }, "g-" + gi));
      }
      return out;
    }

    // A heading and everything under it, as Markdown. Only headings: this is the
    // outline below this entry, not a transcript of the section's prose. The entry
    // is offered only when there IS something below (see the row menu), so an empty
    // result can never be pasted by accident.
    function markdownOfNode(n) {
      var out = [];
      var lvl = Math.min(6, Math.max(1, n.level || 1));
      var hashes = "";
      for (var h = 0; h < lvl; h++) hashes += "#";
      out.push(hashes + " " + (n.title || ""));
      var kids = n.children || [];
      for (var i = 0; i < kids.length; i++) {
        out = out.concat(markdownOfNode(kids[i]));
      }
      return out;
    }
    // The same thing for a whole turn: every heading under one time row, in order.
    function markdownOfGroup(g) {
      var hs = (g && g.headings) || [];
      var out = [];
      for (var i = 0; i < hs.length; i++) {
        var lvl = Math.min(6, Math.max(1, hs[i].level || 1));
        var hashes = "";
        for (var h = 0; h < lvl; h++) hashes += "#";
        out.push(hashes + " " + (hs[i].title || ""));
      }
      return out.join("\n");
    }
    // Put text on the clipboard. The async API needs a secure context (the panel
    // runs on the host page, which is loopback or https) and is unavailable on a
    // plain-http remote visit, so the execCommand path is the fallback rather than
    // an afterthought.
    var copyText = function (text) {
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(String(text));
          return true;
        }
      } catch (e) { /* fall through to the legacy path */ }
      try {
        var ta = document.createElement("textarea");
        ta.value = String(text);
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        if (ta.select) ta.select();
        var ok = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) { return false; }
    };

    // Host-facing locale namespace: the slot declares `locale: "dsh-quick-toc"`, and
    // registering BOTH tables under the same keys is what lets the panel follow the
    // host's language: `T` asks the host translation first and only falls back to the
    // built-in table. Keep the two hand-written tables below in sync with DICTS — the
    // offline suite asserts that every DICTS key exists in both languages, and the
    // host-facing tables are derived from DICTS so they cannot drift.
    var zh = {};
    var en = {};
    (function () {
      for (var key in DICTS.zh) {
        if (!Object.prototype.hasOwnProperty.call(DICTS.zh, key)) continue;
        zh[key] = DICTS.zh[key];
        en[key] = DICTS.en[key] === undefined ? DICTS.zh[key] : DICTS.en[key];
      }
    })();

    // ---------- plugin-configuration card ----------
    // Settings → Plugins → Plugin configuration renders one collapsible card per
    // served settings namespace; this is ours, keyed on the namespace the host half
    // registers. It edits the SAME store the panel writes to, so the two sides are
    // live in both directions. The chrome mirrors the section's own card (radii,
    // borders, spacing, tokens) because a plugin bundle cannot import the section's
    // CSS module.
    function TocSettingsCard(props) {
      var prefs = usePrefs();
      setLanguage(prefs.lang, hostLanguage());
      var snap = prefsStore.host();
      var writable = !!snap && snap.writable === true;
      var user = snap && snap.user && typeof snap.user === "object" ? snap.user : {};
      // Start open where the seat already opened the section: the 0.1.7 plugin pages hand the
      // card a `view` (the reader clicked into the entry or the bundle page to get here), so
      // making them click the card's own header after that was a second expansion for nothing.
      // The rc line's configuration cell passes no props and keeps the collapsed list shape.
      var openState = react.useState(!!(props && (props.defaultOpen === true || props.view === "page")));
      var open = openState[0];
      var setOpen = openState[1];
      var commit = function (patch) { prefsStore.set(patch); };
      var resetField = function (key) { prefsStore.unset(key); };
      // joined segments: one outer frame, the options split by thin dividers —
      // the same control shape the fonttune card uses (heights, fonts, surfaces)
      var seg = function (options, current, onPick) {
        return react_jsx_runtime.jsx("div", {
          className: "dqt-seg",
          children: options.map(function (pair) {
            var on = current === pair[0];
            return react_jsx_runtime.jsx("button", {
              type: "button",
              "aria-pressed": on,
              disabled: !writable,
              onClick: function () { onPick(pair[0]); },
              className: "dqt-segBtn" + (on ? " dqt-segOn" : ""),
              children: pair[1]
            }, pair[0]);
          })
        });
      };
      // the boolean rows use the same joined segments (开启/关闭), not a checkbox
      var onoff = function (on, onToggle) {
        return seg([["on", T("settings.on")], ["off", T("settings.off")]], on ? "on" : "off",
          function (v) { onToggle(v === "on"); });
      };
      // Theme colour dots: the choice IS a colour, so it looks like one. Inline
      // styles (no stylesheet dependency): a 22px dot per option, the selected
      // one ringed. The dot shows the vivid hue; text roles use the readable
      // solid from the same option (see ACCENTS). Labels are listed statically
      // (like every seg row) so the dictionary check sees each key.
      var accentDots = function (current, onPick) {
        var pairs = [["blue", T("settings.accent.blue")], ["red", T("settings.accent.red")],
          ["yellow", T("settings.accent.yellow")], ["green", T("settings.accent.green")],
          ["purple", T("settings.accent.purple")], ["pink", T("settings.accent.pink")]];
        return react_jsx_runtime.jsx("div", {
          className: "dqt-dots",
          role: "radiogroup",
          "aria-label": T("settings.accent"),
          style: { display: "flex", gap: "10px", alignItems: "center", padding: "2px" },
          children: pairs.map(function (pair) {
            var id = pair[0];
            var on = current === id;
            var dot = (ACCENTS[id] || ACCENTS.blue).dot;
            return react_jsx_runtime.jsx("button", {
              type: "button",
              role: "radio",
              "aria-checked": on,
              title: pair[1],
              "aria-label": pair[1],
              disabled: !writable,
              onClick: function () { onPick(id); },
              className: "dqt-dot" + (on ? " dqt-dotOn" : ""),
              style: {
                width: "22px", height: "22px", borderRadius: "50%", padding: 0,
                border: "none", cursor: writable ? "pointer" : "default",
                background: dot, opacity: writable ? 1 : 0.4,
                boxShadow: on ? "0 0 0 2px var(--dsw-alias-bg-base, #fff), 0 0 0 4px " + dot : "inset 0 0 0 1px rgba(128,128,128,0.35)"
              }
            }, id);
          })
        });
      };
      // Percentage sliders (the panel scale and the handle position) — the same
      // control shape as the fonttune card's slider. Dragging only moves a LOCAL
      // value: the settings document is written once the pointer is released (a
      // per-notch rewrite would recompute the panel mid-drag), and the local value
      // stays on screen until the host confirms it, so the readout never bounces back
      // to the old number for a frame. One drag/confirm ledger serves both sliders.
      var _sSliderDrag = react.useState(null); // { field, value } or null
      var sliderDrag = _sSliderDrag[0];
      var setSliderDrag = _sSliderDrag[1];
      var sliderAwaiting = react.useRef({});
      var commitSlider = function (field, pct) {
        sliderAwaiting.current[field] = pct;
        commit(field === "zoom" ? { zoom: pct / 100 }
          : field === "sheetZoom" ? { sheetZoom: pct / 100 }
            // this one is stored as the 0..100 it reads as, not as a ratio
            : field === "glassStrength" ? { glassStrength: pct }
              : { handle: pct / 100 });
      };
      react.useEffect(function () {
        var a = sliderAwaiting.current;
        var settled = false;
        if (a.zoom !== undefined && Math.round(prefs.zoom * 100) === a.zoom) { delete a.zoom; settled = true; }
        if (a.sheetZoom !== undefined && Math.round(prefs.sheetZoom * 100) === a.sheetZoom) { delete a.sheetZoom; settled = true; }
        if (a.handle !== undefined && Math.round(prefs.handle * 100) === a.handle) { delete a.handle; settled = true; }
        if (a.glassStrength !== undefined && Math.round(prefs.glassStrength) === a.glassStrength) { delete a.glassStrength; settled = true; }
        if (settled) setSliderDrag(null);
      }, [prefs.zoom, prefs.sheetZoom, prefs.handle, prefs.glassStrength]);
      react.useEffect(function () {
        if (sliderDrag === null) return undefined;
        var release = function () {
          // one release per drag: a late pointerup must not rewrite the same value
          var f = sliderDrag.field;
          if (sliderAwaiting.current[f] !== undefined) return;
          commitSlider(f, sliderDrag.value);
        };
        window.addEventListener("pointerup", release, true);
        window.addEventListener("touchend", release, true);
        return function () {
          window.removeEventListener("pointerup", release, true);
          window.removeEventListener("touchend", release, true);
        };
      }, [sliderDrag]);
      var sliderCtl = function (field, label, min, max, step, pct) {
        var value = (sliderDrag && sliderDrag.field === field) ? sliderDrag.value : pct;
        return react_jsx_runtime.jsxs("div", {
          children: [
            react_jsx_runtime.jsxs("div", {
              className: "dqt-sliderRow",
              children: [
                react_jsx_runtime.jsx("input", {
                  type: "range",
                  className: "dqt-slider",
                  min: min,
                  max: max,
                  step: step,
                  value: value,
                  disabled: !writable,
                  "aria-label": T(label),
                  onChange: function (e) { setSliderDrag({ field: field, value: Number(e.target.value) }); },
                  onKeyUp: function () { if (sliderDrag && sliderDrag.field === field) commitSlider(field, sliderDrag.value); },
                  onBlur: function () { if (sliderDrag && sliderDrag.field === field) commitSlider(field, sliderDrag.value); }
                }),
                react_jsx_runtime.jsx("span", { className: "dqt-sliderValue", children: value + "%" })
              ]
            }),
            react_jsx_runtime.jsxs("div", {
              className: "dqt-sliderScale",
              children: [
                react_jsx_runtime.jsx("span", { children: min + "%" }),
                react_jsx_runtime.jsx("span", { children: max + "%" })
              ]
            })
          ]
        });
      };
      var zoomControl = sliderCtl("zoom", "settings.zoom", 50, 200, 5, Math.round(prefs.zoom * 100));
      var sheetZoomControl = sliderCtl("sheetZoom", "settings.sheetZoom", 50, 200, 5, Math.round(prefs.sheetZoom * 100));
      var handleControl = sliderCtl("handle", "settings.handle", 0, 100, 1, Math.round(prefs.handle * 100));
      var glassStrengthControl = sliderCtl("glassStrength", "settings.glassStrength", 0, 100, 5, clampPct(prefs.glassStrength, 60));
      var field = function (key, label, hint, control, inline, last) {
        var overridden = Object.prototype.hasOwnProperty.call(user, key);
        var reset = overridden ? react_jsx_runtime.jsx("button", {
          type: "button",
          className: "dqt-pfieldReset",
          disabled: !writable,
          onClick: function () { resetField(key); },
          children: T("settings.resetField")
        }) : null;
        return react_jsx_runtime.jsxs("div", {
          className: "dqt-pfield" + (last ? " dqt-pfieldLast" : ""),
          children: [
            react_jsx_runtime.jsxs("div", {
              className: "dqt-pfieldHead",
              children: [
                react_jsx_runtime.jsx("span", { className: "dqt-pfieldLabel", children: label }),
                overridden ? react_jsx_runtime.jsx("span", { className: "dqt-poverridden", children: T("settings.overridden") }) : null,
                reset,
                inline ? react_jsx_runtime.jsx("span", { className: "dqt-pinline", children: control }) : null
              ]
            }),
            hint ? react_jsx_runtime.jsx("p", { className: "dqt-phint", children: hint }) : null,
            inline ? null : control
          ]
        }, key);
      };
      var levelsControl = function (inline) {
        return react_jsx_runtime.jsx("div", {
          className: "dqt-pseg" + (inline ? " dqt-psegInline" : ""),
        children: LEVELS_ALL.map(function (lv) {
          var on = prefs.levels.indexOf(lv) !== -1;
          return react_jsx_runtime.jsx("button", {
            type: "button",
            disabled: !writable,
            onClick: function () {
              var next;
              if (on) {
                next = prefs.levels.filter(function (x) { return x !== lv; });
                if (next.length === 0) next = LEVELS_ALL.slice(); // never leave the panel empty
              } else {
                next = LEVELS_ALL.filter(function (x) { return x === lv || prefs.levels.indexOf(x) !== -1; });
              }
              commit({ levels: next });
            },
            title: (on ? T("levels.hide") : T("levels.show")) + lv,
            className: "dqt-psegBtn" + (on ? " dqt-psegOn" : ""),
            children: "H" + lv
          }, "lv-" + lv);
        })
      });
      };
      var fields = [
        field("lang", T("settings.language"), T("settings.language.tip"),
          seg([["auto", T("settings.lang.auto")], ["zh", T("settings.lang.zh")], ["en", T("settings.lang.en")]], prefs.lang,
            function (v) { commit({ lang: v }); }), true),
        field("dock", T("settings.dock"), "",
          seg([["left", T("settings.dock.left")], ["right", T("settings.dock.right")]], prefs.dock,
            function (v) { commit({ dock: v }); }), true),
        // one joined frame, three options: the reader chooses which views EXIST, not
        // which one happens to be in front
        field("surface", T("settings.surface"), "",
          seg([["both", T("settings.surface.both")], ["panel", T("settings.surface.panel")], ["curtain", T("settings.surface.curtain")]],
            prefs.surface || "both", function (v) { commit({ surface: v }); }), true),
        // how the scroll position is drawn: a short thumb, or a band that also shows
        // how much of the list is on screen. The ticks are there either way.
        field("scrollbar", T("settings.scrollbar"), "",
          seg([["bar", T("settings.scrollbar.bar")], ["band", T("settings.scrollbar.band")]],
            prefs.scrollbar || "bar", function (v) { commit({ scrollbar: v }); }), true),
        field("levels", T("settings.levels"), "", levelsControl(true), true),
        field("density", T("settings.density"), "",
          seg([["comfy", T("settings.density.comfy")], ["compact", T("settings.density.compact")]], prefs.density,
            function (v) { commit({ density: v }); }), true),
        field("accent", T("settings.accent"), "",
          accentDots(prefs.accent, function (v) { commit({ accent: v }); }), true),
        field("glass", T("settings.glass"),
          T("settings.glass.tip") + (autoGlassOff ? " " + T("settings.glass.autoOff") : ""),
          // Turning the material ON is also the reader's answer to an automatic
          // verdict: the tip already promises "you can turn it back on", so honour it
          // (the flag lives in localStorage, and the next render reads it again).
          onoff(prefs.glass, function (v) {
            if (v) clearAutoGlassOff();
            commit({ glass: v });
          }), true),
        field("glassStrength", T("settings.glassStrength"), T("settings.glassStrength.tip"), glassStrengthControl, false),
        field("zoom", T("settings.zoom"), T("settings.zoom.tip"), zoomControl, false),
        field("sheetZoom", T("settings.sheetZoom"), T("settings.sheetZoom.tip"), sheetZoomControl, false),
        field("handle", T("settings.handle"), T("settings.handle.tip"), handleControl, false),
        field("fuzzy", T("settings.fuzzy"), "", onoff(prefs.fuzzy, function (v) { commit({ fuzzy: v }); }), true),
        field("hover", T("settings.hover"), "", onoff(prefs.hover, function (v) { commit({ hover: v }); }), true),
        field("remember", T("settings.remember"), "", onoff(prefs.remember, function (v) { commit({ remember: v }); }), true),
        field("debug", T("settings.debug"), T("settings.debug.tip"), onoff(prefs.debug, function (v) { commit({ debug: v }); }), true, true)
      ];
      return react_jsx_runtime.jsxs("li", {
        className: "dqt-pcard" + (open ? " dqt-pcardOpen" : ""),
        children: [
          react_jsx_runtime.jsxs("button", {
            type: "button",
            className: "dqt-phead",
            "aria-expanded": open,
            onClick: function () { setOpen(!open); },
            children: [
              react_jsx_runtime.jsxs("span", { className: "dqt-pheadText", children: [
                react_jsx_runtime.jsx("span", { className: "dqt-pname", children: T("panel.title") }),
                react_jsx_runtime.jsx("span", { className: "dqt-pdesc", children: T("settings.desc") })
              ] }),
              // The host's own chevron (IconChevronDownOutline14): a filled 14x14 glyph.
              // A text arrowhead ("⌄") sat in a 20px line box, so its ink hung off the
              // box centre — rotating it swung the glyph sideways instead of turning it
              // in place — and at text weight it never matched the host's other icons.
              // The class goes on the <svg> itself, exactly as the host's PluginCard does,
              // so `transform:rotate(180deg)` turns around the icon's own centre.
              react_jsx_runtime.jsx("svg", {
                className: "dqt-pchev" + (open ? " dqt-pchevOpen" : ""),
                width: 14,
                height: 14,
                viewBox: "0 0 14 14",
                fill: "none",
                "aria-hidden": "true",
                children: react_jsx_runtime.jsx("path", {
                  d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z",
                  fill: "currentColor"
                })
              })
            ]
          }),
          open ? react_jsx_runtime.jsx("div", {
            className: "dqt-pbody",
            children: [
              writable ? null : react_jsx_runtime.jsx("p", { className: "dqt-preadOnly", role: "status", children: T("settings.readOnly") }),
              fields
            ]
          }) : null
        ]
      });
    }

    // The 0.1.7 Plugins page's own entry for this plugin (`plugins.item`). That seat asks one
    // component for two views: a one-line `summary` for the entry in its Official group, and
    // the `page` body once the entry is opened. The summary answers with the card's own
    // description and every other view is the card itself, already open — the click that
    // opened the entry IS the expansion gesture.
    function TocCardPage(props) {
      if (props && props.view === "summary") return T("settings.desc");
      return react_jsx_runtime.jsx(TocSettingsCard, { defaultOpen: true });
    }

    // Declared client services only. `slots` and `locale` exist on every supported line;
    // the settings service is looked up with `ctx.get` instead (see `pickSettingsScope`),
    // because declaring a name a host does not provide parks the whole package.
    var inject = ["slots", "locale"];

    function apply(ctx) {
      // the settings button's navigation looks host services up through this
      settingsHostCtx = ctx;
      ctx.effect(function () {
        return ctx.locale.register("dsh-quick-toc", { zh: zh, en: en });
      }, "dsh-quick-toc: dictionaries");

      // The host's translate function for our namespace is what makes "follow the
      // host" work: `T` prefers it, so the panel speaks whatever language DSH is in.
      // Optional on purpose — a host without a locale service leaves the built-in
      // table in charge.
      if (ctx.locale && typeof ctx.locale.bind === "function") {
        try {
          var bound = ctx.locale.bind("dsh-quick-toc");
          hostTranslate = function (key) {
            try {
              var s = bound(key);
              // the host echoes the key back for anything it cannot translate, and the
              // built-in table is the better fallback in that case
              return typeof s === "string" && s !== key ? s : undefined;
            } catch (e) {
              return undefined;
            }
          };
        } catch (e) {
          hostTranslate = null;
        }
      }

      // Two open DSH tabs should agree: the other tab's write to one of these keys
      // arrives here as a `storage` event, and the store re-reads and notifies, so the
      // panel and the configuration card both follow along.
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("storage", function () { prefsStore.reload(); });
      }

      // Bridge to the host session face, used to open a turn whose events the
      // paged window has not loaded: ctx.sessions.binding(id).session.loadThrough(seq)
      // is the host's documented "page history backwards until the window covers
      // seq" jump loader.
      //
      // The client plugin facade offers two ways in: a direct `ctx.sessions`
      // property read (which demands `inject: ["sessions"]` on the returned plugin
      // object, and the runtime then PARKS the whole package whenever that provider
      // is absent) and `ctx.get(name)`, the declaration-free lookup. This uses the
      // lookup — deliberately optional, so a host without the session controller
      // still gets a working outline, and callers report the missing loader
      // instead of the panel disappearing.
      var host = {
        sessions: function () {
          try {
            return typeof ctx.get === "function" ? (ctx.get("sessions") || null) : null;
          } catch (e) {
            return null;
          }
        },
        // The workspace registry owns the archive set the sidebar filters with
        // (list.getSnapshot().archivedSessionIds). Cross-session hits are filtered
        // by the SAME rule, so a hit the sidebar would hide is never offered here.
        workspaces: function () {
          try {
            return typeof ctx.get === "function" ? (ctx.get("workspaces") || null) : null;
          } catch (e) {
            return null;
          }
        },
        // The alpha's session navigation (uiWorkspace.openSession); the older line has no
        // such service and switches sessions through `sessions.open` instead. Optional by
        // the same rule: whichever exists is used, and neither existing is reported.
        uiWorkspace: function () {
          try {
            return typeof ctx.get === "function" ? (ctx.get("uiWorkspace") || null) : null;
          } catch (e) {
            return null;
          }
        }
      };

      // Recent DSH (0.1.5-rc.1): session-scoped hooks (useChat/useSession/sessionId) only arrive
      // inside a declared session slot. Register the panel into the session-scoped
      // conversation.input.overlay (list/additive) so it receives useChat; the panel
      // itself renders a fixed, frame-floating dock, so the overlay seat is just the
      // hook source (it is NOT the panel's visual container).
      ctx.slots.inject("conversation.input.overlay", function () {
        return ctx.slots.register({
          name: "conversation.input.overlay",
          id: "quick-toc",
          order: 90,
          locale: "dsh-quick-toc"
        }, function OutlinePanelWithHost(props) {
          // the panel needs the host bridge plus the session id it was registered for
          return OutlinePanel(Object.assign({}, props, { tocHost: host }));
        });
      });

      // The client settings scope: the browser face of the settings namespace the host
      // half serves. The store adopts its snapshot as the authoritative layer for the
      // host-backed fields and routes writes to it; on a host without either dialect (or
      // on a non-loopback page, where DSH keeps settings read-only) the localStorage
      // mirror keeps every preference working, exactly as 0.5.x did.
      //
      // TWO DIALECTS, ONE SHAPE. Up to DSH 0.1.5-rc.2 the host serves a
      // `settingsScope` service whose `bind({namespace})` returns a namespace scope; from
      // 0.1.7-alpha.1 on, that service is gone and the same object is handed out by the
      // `configForms` service per PROFILE ENTRY ID (`get(id)`). Both expose
      // `getSnapshot()` / `mutate(ops)` / `unset(field)` over the same snapshot fields, so
      // one adapter covers them.
      //
      // Neither is declared in `inject`: a name the running host does not provide parks
      // the whole package until it appears, and on 0.1.7-alpha.1 that turned into a web
      // boot that never finished (`1 entry did not activate: dsh-quick-toc: pending
      // (waiting for service: settingsScope)`), taking the entire GUI with it. Both
      // declaration-free routes are tried — `ctx.get(name)` first, then the service
      // property the older line has always offered — and a missing service simply leaves
      // the localStorage layer in charge.
      var getService = function (name) {
        try {
          if (typeof ctx.get === "function") {
            var found = ctx.get(name);
            if (found) return found;
          }
        } catch (e) { /* fall through to the property read */ }
        try {
          return ctx[name] || null;
        } catch (e) {
          return null;
        }
      };
      // Which namespace the `configForms` dialect should be asked for. Its key is the
      // profile entry id, which the installing profile's patch decides (this package's own
      // cordis.patch.yml inserts the row as `quick-toc`), so the served schema is what
      // identifies us: a namespace carrying this plugin's own fields is ours whatever it
      // is called.
      var formsNamespace = function (forms) {
        var candidates = ["quick-toc", "dsh-quick-toc"];
        var served = [];
        try {
          var view = forms.describe ? forms.describe().getSnapshot().view : null;
          served = (view && view.namespaces) || [];
        } catch (e) {
          served = [];
        }
        for (var i = 0; i < served.length; i++) {
          var ns = served[i] || {};
          var json = "";
          try { json = JSON.stringify(ns.schema || {}); } catch (e) { json = ""; }
          if (json.indexOf("sheetZoom") >= 0 && json.indexOf("autoLoad") >= 0) return ns.ns;
        }
        // An EMPTY describe view means the settings document has not arrived yet
        // (measured on 0.1.7-rc.1: `served=[]` while the document loads), NOT that
        // the host serves nothing. Guessing a candidate name here binds the card
        // to a form that never answers, and every write silently stayed in this
        // browser's mirror instead of the settings document; the caller waits for
        // the view instead.
        if (served.length === 0) return null;
        for (var j = 0; j < candidates.length; j++) {
          try {
            var form = forms.get(candidates[j]);
            if (form && form.getSnapshot && form.getSnapshot().status === "ready") return candidates[j];
          } catch (e) { /* try the next candidate */ }
        }
        // The settings mirror can still be LOADING when a plugin applies, so the readiness
        // check above may not have matched yet (DSH 0.1.7-rc.1 answers `status: "loading"`
        // at this point, while 0.1.5-rc.x's `settingsScope` answered immediately). The
        // scope subscribes to the form and adopts its snapshot when the document arrives,
        // so any existing form is enough: take the first candidate that HAS one instead of
        // blindly naming the first candidate (which can be a name with no form at all).
        for (var k = 0; k < candidates.length; k++) {
          try {
            if (forms.get(candidates[k])) return candidates[k];
          } catch (e) { /* try the next candidate */ }
        }
        return null;
      };
      var pickSettingsScope = function () {
        var scope = getService("settingsScope");
        if (scope && typeof scope.bind === "function") {
          try {
            var bound = scope.bind({ namespace: NAMESPACE });
            if (bound) return bound;
          } catch (e) { /* fall through to the newer dialect */ }
        }
        var forms = getService("configForms");
        if (forms && typeof forms.get === "function") {
          try {
            var ns = formsNamespace(forms);
            // null = the describe view has not arrived: no scope yet, the caller
            // waits for it instead of binding to a name the host does not serve.
            if (ns === null) return null;
            return forms.get(ns);
          } catch (e) { /* leave the localStorage layer in charge */ }
        }
        return null;
      };
      // Host layer first: bind it, and on 0.1.7 WAIT for the settings document —
      // its `configForms` describe view is empty until the document arrives, and
      // binding a guessed namespace there left the card reading and writing this
      // browser's mirror while the settings document sat untouched.
      var seatsOffered = false;
      var offerSeats = function () {
        if (seatsOffered) return;
        seatsOffered = true;
        ctx.slots.inject("plugins.bundle.config", function () {
          return ctx.slots.register({
            name: "plugins.bundle.config",
            key: "dsh-quick-toc",
            locale: "dsh-quick-toc"
          }, TocSettingsCard);
        });
        // (the `plugins.item` seat is gone on purpose: that slot renders in the
        // Plugins page's OFFICIAL group, and this plugin is not an official one.
        // The complete card lives on the package's own page in the Installed group
        // instead — the `plugins.bundle.config` seat above, whose entry carries the
        // package's localized title/description from locale/*.json.)
        ctx.slots.inject("settings.plugin.item", function () {
          return ctx.slots.register({
            name: "settings.plugin.item",
            key: NAMESPACE,
            locale: "dsh-quick-toc"
          }, TocSettingsCard);
        });
      };
      var tryAttachHost = function () {
        var scope = pickSettingsScope();
        if (!scope) return false;
        try {
          prefsStore.attachHost(scope);
        } catch (e) {
          console.warn("[dsh-quick-toc] settings scope unavailable, preferences stay in this browser:", e);
          return false;
        }
        offerSeats();
        return true;
      };
      if (!tryAttachHost()) {
        var formsMirror = null;
        try {
          var formsService = getService("configForms");
          formsMirror = formsService && typeof formsService.describe === "function" ? formsService.describe() : null;
        } catch (e) { formsMirror = null; }
        if (formsMirror && typeof formsMirror.subscribe === "function") {
          var offMirror = null;
          var adopt = function () {
            if (tryAttachHost() && typeof offMirror === "function") offMirror();
          };
          offMirror = formsMirror.subscribe(adopt);
          if (typeof formsMirror.ensure === "function") formsMirror.ensure();
          adopt();
        }
        // A host that never serves a document still gets the card, reading and
        // writing this browser's mirror — the documented fallback layer. The
        // delay only exists so a slow document is preferred over the fallback.
        if (!seatsOffered) {
          setTimeout(function () {
            if (!seatsOffered) offerSeats();
          }, 4000);
        }
      }

      // The plugin-configuration card, in whichever seat the running host offers:
      //  * up to rc.2 it is a keyed `settings.plugin.item` cell under
      //    Settings → Plugins → Plugin configuration, keyed by the settings namespace;
      //  * on 0.1.7 the Plugins page's Official group lists one entry per plugin
      //    (`plugins.item`) and the bundle page carries the bundle's own configuration
      //    (`plugins.bundle.config`, keyed by the npm package name). A row-level cell
      //    (`plugins.row.config`, keyed `<package>#<row id>`) exists too, but a
      //    registration there did not reach that page in 0.1.7-alpha.1 while the bundle
      //    cell did — and these preferences are the plugin's, not one row's, so the
      //    bundle page is the right seat for them.
      // Registering into a slot a given host never declares is inert, so all three are
      // offered together, once the host layer bound (or the fallback timer fired).
    }

    exports.name = "dsh-quick-toc"; // runner attributes slot entries to this registrant
    exports.apply = apply;
    exports.inject = inject;
    // Which build the page actually loaded. A stale client bundle looks exactly
    // like a broken feature, so this one string settles it in a single look:
    // type __dqtBuild in the console.
    try { if (typeof window !== "undefined") window.__dqtBuild = "0.10.0-glass-card"; } catch (e) {}

    // inject the small keyframe + panel-scrollbar stylesheet once
    (function () {
      if (typeof document === "undefined") return;
      if (document.getElementById("dsh-quick-toc-css")) return;
      var s = document.createElement("style");
      s.id = "dsh-quick-toc-css";
      s.textContent = "@keyframes dqt-spin{to{transform:rotate(360deg)}}@keyframes dqt-fade-in{from{opacity:0}to{opacity:1}}@keyframes dqt-fade-out{from{opacity:1}to{opacity:0}}" +
        "@keyframes dqt-pop-in{from{opacity:0;transform:scale(0.7)}to{opacity:1;transform:scale(1)}}@keyframes dqt-pop-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(0.7)}}" +
        // the level picker's enter/exit animations live here as classes so React
        // re-renders (which rewrite inline styles) cannot restart or cancel them
        ".dqt-levels-pop{animation:dqt-pop-in 0.22s cubic-bezier(0.22, 0.9, 0.3, 1) both;will-change:transform,opacity}" +
        // hover preview card: fades in place, and fades OUT when the pointer
        // leaves (both as stylesheet classes so re-renders cannot cancel them).
        // The pinned card wears the same two classes, so pinning, unpinning, Esc, a
        // click outside and a panel close all animate; `.dqt-hover-static` is for the
        // card that is ADOPTED from the hover card (it is already on screen, so it must
        // not re-play the entrance and blink).
        ".dqt-hover{animation:dqt-fade-in 0.12s linear both}" +
        // the bookmark view is a different list riding on top of the outline: it eases
        // in rather than appearing between two frames
        ".dqt-marks-overlay{animation:dqt-fade-in 0.16s linear both}" +        ".dqt-hover-static{animation:none}" +
        ".dqt-hover-closing{animation:dqt-fade-out 0.16s cubic-bezier(0.2, 0.9, 0.3, 1) both;pointer-events:none}" +
        // the outline row menu: same vocabulary as the level picker (a small pop)
        ".dqt-rowmenu{animation:dqt-pop-in 0.14s cubic-bezier(0.22, 0.9, 0.3, 1) both;will-change:transform,opacity}" +
        ".dqt-rowmenu-closing{animation:dqt-pop-out 0.14s cubic-bezier(0.2, 0.9, 0.3, 1) both;pointer-events:none;will-change:transform,opacity}" +
        // transient edge banner over the bottom of the outline list
        "@keyframes dqt-toast-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}" +
        "@keyframes dqt-toast-out{from{opacity:1;transform:none}to{opacity:0;transform:none}}" +
        ".dqt-toast{animation:dqt-toast-in 0.2s cubic-bezier(0.22, 0.9, 0.3, 1) both}" +
        ".dqt-toast-closing{animation:dqt-toast-out 0.42s linear both}" +
        // questions-only switch: fade the list out, swap the mode while it is
        // invisible, fade it back in (the two lists never blend mid-swap)
        ".dqt-mode-out{animation:dqt-fade-out 0.15s linear both}" +
        ".dqt-mode-in{animation:dqt-fade-in 0.26s cubic-bezier(0.22, 0.9, 0.3, 1) both}" +
        // the curtain FLIES DOWN from above the line it hangs from and flies back up
        // on the way out — the same vocabulary as the docked panel sliding in from its
        // edge. The clip box it lives in (see the portal) is what keeps it from being
        // seen above that line, so it reads as emerging from under the view tabs.
        // K: the curtain drops a hair past its resting line and settles back, so it
        // reads as a sheet landing rather than a panel arriving at a coordinate.
        // The overshoot is small and late (88%) so the settle is a long, soft
        // exhale — at 70%/6px it read as a hard snap.
        // K: the curtain drops a hair past its resting line and settles back.
        // The settle gets its OWN timing function and a long segment (62% -> 100%):
        // with the overshoot at 88% the return lasted 55ms and, because the drop's
        // ease-out is fast at a segment's start, it read as a snap back into place.
        // At the turning point the velocity is zero, so that leg eases IN as well as
        // out — that is what makes it a settle instead of a bounce.
        "@keyframes dqt-sheet-in{from{transform:translateY(calc(-100% - 24px));animation-timing-function:cubic-bezier(0.22, 0.9, 0.3, 1)}62%{transform:translateY(0) scaleY(1.014);animation-timing-function:cubic-bezier(0.45, 0, 0.25, 1)}to{transform:translateY(0) scaleY(1)}}" +
        // The retract has to clear the shadow too, not just the sheet: the sheet is
        // 24px shorter than its shell (that strip is where the drop shadow lands),
        // so `translateY(-100%)` parked its own shadow exactly at the shell's top
        // edge and the state flip 40ms later blinked that band away.
        "@keyframes dqt-sheet-out{from{transform:translateY(0)}to{transform:translateY(calc(-100% - 24px))}}" +
        // 0.5s: the drop is 62% of it and the settle the rest, so the settle is a
        // readable ~190ms rather than a two-frame correction
        ".dqt-sheet-open{animation:dqt-sheet-in 0.5s cubic-bezier(0.22, 0.9, 0.3, 1) both;will-change:transform}" +
        ".dqt-sheet-closing{animation:dqt-sheet-out 0.3s cubic-bezier(0.4, 0, 1, 1) both;pointer-events:none;will-change:transform}" +
        // The curtain's own drop and retract are deliberately NOT gated on
        // `prefers-reduced-motion`: with the host system's animations switched off (Windows
        // "animation effects", which is what Chromium reports as reduce) the curtain used to
        // appear and vanish with no motion at all — reported three times, and the reader wants
        // the movement itself. The droplet that opens it is exempt for the same reason (see
        // below); the plugin's remaining animation, the questions-only cross-fade, still
        // honours the preference, where "less motion" is what the reader actually wants.
        // The curtain handle is a droplet resting on the view-tab strip's lower line:
        // its silhouette flares into two concave fillets at the line (surface tension,
        // not a detached pill). It grows out of the line when it appears — after a
        // retract as much as on first paint — and the click squeezes it flat against
        // the line before the curtain takes over (see the element's own transform).
        // Both ends of the pair are flush with the line — 0 -> 1 here, 1 -> 0 on the
        // press — so the two directions are one motion and its rewind in their
        // endpoints as well as in their curves.
        "@keyframes dqt-handle-pop{from{transform:scaleY(0)}to{transform:scaleY(1)}}" +
        ".dqt-sheet-handle{transform-origin:50% 100%}" +
        // coming back it is the press read backwards: FAST OUT OF THE LINE — 74% of the
        // easing is done 30ms in — and then the rest settles over the remaining 170ms.
        // `cubic-bezier(0, 0.55, 0.25, 1)` is exactly `cubic-bezier(0.75, 0, 1, 0.45)`
        // mirrored, which is the curve the press uses.
        ".dqt-sheet-handle>svg{animation:dqt-handle-pop 0.2s cubic-bezier(0, 0.55, 0.25, 1) both;transform-origin:50% 100%}" +
        // NOT gated on `prefers-reduced-motion`, for the same reason as the curtain's own
        // drop: this is the droplet coming back out of the line, and with the host system's
        // animations switched off (Windows "animation effects" — what Chromium reports as
        // reduce) it used to appear at full size in one frame while the press that hid it was
        // still animated, which reads as a missing animation rather than a calmer one.
        // keyboard cursor: an INSET outline plus a whisper of fill, so it never
        // reflows the row and stays distinct from the reading position's blue box
        // (which keeps the 3px left accent bar and the pastel fill)
        ".dqt-nav{box-shadow:inset 0 0 0 1px #4F8CFF;background:rgba(79,140,255,0.10);border-radius:6px}" +
        ".dqt-nav:focus{outline:none}" +
        // the list itself never draws a focus ring — the cursor row is the indicator
        ".dqt-list:focus-visible{outline:none}" +
        // screen-reader-only live region
        ".dqt-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0}" +
        // the fade is decoration: a reader who asked for less motion gets the swap
        "@media (prefers-reduced-motion: reduce){.dqt-mode-out,.dqt-mode-in{animation:none}}" +
        // exit: starts moving immediately (fast attack), so the dismiss feels snappy
        ".dqt-levels-pop-closing{animation:dqt-pop-out 0.14s cubic-bezier(0.2, 0.9, 0.3, 1) both;will-change:transform,opacity}" +
        // Hide the native scrollbar entirely (no arrow buttons, no grey bar) —
        // custom webkit scrollbar styling was not reliably suppressing the
        // default arrows, so a hidden native bar + the panel's inner shadow gives
        // the cleanest look. Scrolling still works (auto-follow + wheel-load-older).
        ".dqt-list{scrollbar-width:none;-ms-overflow-style:none}" +
        ".dqt-list::-webkit-scrollbar{display:none;width:0;height:0}" +
        ".dqt-list::-webkit-scrollbar-button{display:none;height:0;width:0}" +
        ".dqt-list::-webkit-scrollbar-track{background:transparent}" +
        ".dqt-list::-webkit-scrollbar-thumb{background:transparent}" +
        ".dqt-list::-webkit-scrollbar-corner{background:transparent}" +
        // the header scrolls sideways once the four controls fill it: the native bar
        // would be taller than the row, so it is hidden (the wheel still scrolls)
        ".dqt-header{scrollbar-width:none;-ms-overflow-style:none}" +
        ".dqt-header::-webkit-scrollbar{display:none;width:0;height:0}" +
        ".dqt-header::-webkit-scrollbar-thumb{background:transparent}" +
        // Plugin-configuration card (Settings → Plugins → Plugin configuration).
        // The chrome reproduces the section's own card — a plugin bundle cannot
        // import that CSS module — with the same tokens, radii and spacing.
        ".dqt-pcard{border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-3);border-radius:16px;list-style:none;transition:border-color .16s,background .16s}" +
        ".dqt-pcard:hover{border-color:var(--dsw-alias-label-dimmed)}" +
        ".dqt-pcardOpen{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}" +
        ".dqt-phead{appearance:none;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:0 0;border:0;border-radius:12px;align-items:center;gap:12px;padding:14px 16px;display:flex}" +
        ".dqt-phead:focus-visible{outline:2px solid #4F8CFF;outline-offset:-2px}" +
        ".dqt-pheadText{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex}" +
        ".dqt-pname{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:1.4}" +
        ".dqt-pdesc{color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}" +
        ".dqt-pchev{color:var(--dsw-alias-label-tertiary);flex:none;transition:transform .16s}" +
        ".dqt-pchevOpen{transform:rotate(180deg)}" +
        ".dqt-pbody{border-top:.5px solid var(--dsw-alias-border-l2);margin:0 16px;padding-bottom:8px}" +
        ".dqt-preadOnly{color:var(--dsw-alias-label-tertiary);margin:12px 0 0;font-size:12px;line-height:1.5}" +
        ".dqt-pfield{padding:14px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}" +
        ".dqt-pfieldLast{border-bottom:0}" +
        ".dqt-pfieldHead{align-items:center;gap:8px;display:flex}" +
        ".dqt-pfieldLabel{color:var(--dsw-alias-label-primary);font-size:14px;font-weight:400;line-height:22px}" +
        ".dqt-poverridden{flex:none;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l3);border-radius:999px;padding:1px 8px;font-size:11px;line-height:16px}" +
        ".dqt-pfieldReset{flex:none;appearance:none;font:inherit;cursor:pointer;background:0 0;border:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;padding:0}" +
        ".dqt-pfieldReset:hover:not(:disabled){color:var(--dsw-alias-label-primary)}" +
        ".dqt-pfieldReset:disabled{opacity:.4;cursor:default}" +
        ".dqt-pinline{flex:1;justify-content:flex-end;align-items:center;gap:10px;display:flex}" +
        ".dqt-phint{color:var(--dsw-alias-label-tertiary);margin:4px 0 0;font-size:12px;line-height:18px}" +
        ".dqt-pseg{align-items:center;flex-wrap:wrap;gap:6px;margin-top:10px;display:flex}" +
        ".dqt-psegInline{margin-top:0}" +
        ".dqt-psegBtn{appearance:none;font:inherit;cursor:pointer;height:28px;padding:0 12px;color:var(--dsw-alias-label-secondary);background:0 0;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;font-size:13px;line-height:18px}" +
        ".dqt-psegBtn:hover:not(:disabled):not(.dqt-psegOn){background:var(--dsw-specific-sidebar-nav-item-hover)}" +
        ".dqt-psegBtn:disabled{opacity:.4;cursor:default}" +
        ".dqt-psegOn{color:var(--dsw-alias-label-primary);background:var(--dsw-specific-sidebar-nav-item-active);border-color:transparent}" +
        // joined segmented control — one outer frame, options split by thin
        // dividers; same heights, fonts and surfaces as the fonttune card's
        ".dqt-seg{flex:none;display:inline-flex;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l3);border-radius:8px}" +
        ".dqt-segBtn{appearance:none;font:inherit;cursor:pointer;height:28px;padding:0 14px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;border-left:.5px solid var(--dsw-alias-border-l3);font-size:13px;line-height:18px}" +
        ".dqt-segBtn:first-child{border-left:none}" +
        ".dqt-segBtn:hover:not(:disabled):not(.dqt-segOn){background:var(--dsw-specific-sidebar-nav-item-hover)}" +
        ".dqt-segBtn:disabled{opacity:.4;cursor:default}" +
        ".dqt-segOn{color:var(--dsw-alias-label-primary);background:var(--dsw-specific-sidebar-nav-item-active)}" +
        // scale slider — the fonttune card's slider shape (track, readout, end labels)
        ".dqt-sliderRow{align-items:center;gap:10px;margin-top:10px;display:flex}" +
        ".dqt-slider{flex:1;min-width:0;height:20px;accent-color:#4F8CFF}" +
        ".dqt-slider:disabled{opacity:.4;cursor:default}" +
        ".dqt-sliderValue{flex:none;min-width:56px;text-align:right;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;font-variant-numeric:tabular-nums}" +
        ".dqt-sliderScale{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px;display:flex;justify-content:space-between}";
      document.head.appendChild(s);
    })();

    return module.exports;
  }
});
