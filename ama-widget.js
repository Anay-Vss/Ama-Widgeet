/**
 * ╔══════════════════════════════════════════════════════════╗
 * ║              AMA Widget  —  v6.0  (Plugin)               ║
 * ║  Drop-in AI chat assistant. Zero dependencies.           ║
 * ║                                                          ║
 * ║  USAGE:                                                  ║
 * ║    <script>                                              ║
 * ║      window.AMAConfig = {                                ║
 * ║        siteName:      "My App",                          ║
 * ║        accentColor:   "#6d28d9",                         ║
 * ║        botName:       "Aria",                            ║
 * ║        placeholder:   "Ask anything…",                   ║
 * ║        suggestions: [                                    ║
 * ║          { icon:"💸", text:"How does pricing work?",     ║
 * ║            tag:"Billing" },                              ║
 * ║        ],                                                ║
 * ║        onMessage: async (msg, history) => {              ║
 * ║          return "Your AI reply here";                    ║
 * ║        }                                                 ║
 * ║      };                                                  ║
 * ║    </script>                                             ║
 * ║    <script src="ama-widget.js"></script>                 ║
 * ╚══════════════════════════════════════════════════════════╝
 */
(function () {
  "use strict";

  /* ── Config ──────────────────────────────────────────── */
  const CFG = Object.assign({
    siteName:    "Assistant",
    botName:     "Aria",
    accentColor: "#6d28d9",
    placeholder: "Search or ask anything…",
    suggestions: [
      { icon:"💸", text:"How does pricing work?",         tag:"Billing"   },
      { icon:"🔌", text:"How do I integrate this?",       tag:"Dev"       },
      { icon:"🔒", text:"Is my data secure?",             tag:"Security"  },
      { icon:"📦", text:"How do I install the SDK?",      tag:"Developer" },
      { icon:"🔑", text:"How does authentication work?",  tag:"API"       },
      { icon:"⚡", text:"What makes this different?",     tag:"Product"   },
    ],
    onMessage: null,
  }, window.AMAConfig || {});

  /* ── Fallback replies ────────────────────────────────── */
  const FALLBACKS = [
    "Great question! Could you share a bit more detail so I can point you in the right direction?",
    "Based on what I know, the best next step is to check the official documentation — or ask me something more specific.",
    "Happy to help! Let me know which area you're focused on — pricing, auth, integration, or security.",
  ];
  let fbIdx = 0;
  const getFallback = () => FALLBACKS[fbIdx++ % FALLBACKS.length];

  /* ── State ───────────────────────────────────────────── */
  let searchHistory = [];
  try { searchHistory = JSON.parse(sessionStorage.getItem("ama_hist6")||"[]"); } catch(_){}
  let dialogOpen=false, chatOpen=false, chatBusy=false;
  const chatHistory = [];

  /* ── Accent helpers ──────────────────────────────────── */
  function hexToRgb(hex){
    const r=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return r?{r:parseInt(r[1],16),g:parseInt(r[2],16),b:parseInt(r[3],16)}:null;
  }
  const ar = hexToRgb(CFG.accentColor);
  const A  = ar ? `${ar.r},${ar.g},${ar.b}` : "109,40,217";

  /* ══════════════════════════════════════════════════════
     CSS  —  Light mode
  ══════════════════════════════════════════════════════ */
  const css = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap');

#ama6-root*,#ama6-root*::before,#ama6-root*::after{
  box-sizing:border-box;margin:0;padding:0;
  font-family:'DM Sans',system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;
}

/* ── Floater ── */
#ama6-floater{
  position:fixed;right:28px;bottom:28px;
  display:flex;align-items:center;gap:10px;
  height:52px;padding:0 22px 0 16px;
  background:#fff;
  border:1.5px solid rgba(${A},0.2);
  border-radius:26px;
  cursor:pointer;z-index:2147483640;
  color:#1a1a2e;font-size:13.5px;font-weight:600;
  letter-spacing:-0.01em;white-space:nowrap;
  box-shadow:0 4px 20px rgba(${A},0.12),0 1px 4px rgba(0,0,0,0.05);
  transition:transform .25s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease;
  user-select:none;
}
#ama6-floater:hover{
  transform:translateY(-3px);
  box-shadow:0 0 0 4px rgba(${A},0.1),0 12px 32px rgba(${A},0.18);
}
#ama6-floater:active{transform:scale(.96);}
.ama6-fl-pulse{
  width:8px;height:8px;border-radius:50%;
  background:#22c55e;flex-shrink:0;position:relative;
}
.ama6-fl-pulse::after{
  content:'';position:absolute;inset:-3px;
  border-radius:50%;border:2px solid #22c55e;
  animation:ama6-pulse 2.2s ease-out infinite;opacity:0;
}
@keyframes ama6-pulse{0%{transform:scale(.5);opacity:.8;}100%{transform:scale(2);opacity:0;}}
.ama6-fl-icon{
  width:28px;height:28px;border-radius:10px;
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.7));
  display:flex;align-items:center;justify-content:center;
  font-size:13px;flex-shrink:0;color:#fff;
  box-shadow:0 3px 10px rgba(${A},0.3);
}
.ama6-fl-label{font-size:13.5px;font-weight:600;color:#1a1a2e;}

/* ── Backdrop ── */
#ama6-backdrop{
  position:fixed;inset:0;
  background:rgba(15,12,28,0.32);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  z-index:2147483641;opacity:0;pointer-events:none;
  transition:opacity .28s ease;
}
#ama6-backdrop.open{opacity:1;pointer-events:all;}

/* ── Dialog ── */
#ama6-dialog{
  position:fixed;top:50%;left:50%;
  transform:translate(-50%,-44%) scale(.95);
  width:min(660px,94vw);
  max-height:78vh;
  background:#fff;
  border:1px solid rgba(0,0,0,0.08);
  border-radius:22px;
  box-shadow:0 8px 48px rgba(0,0,0,0.13),0 1px 4px rgba(0,0,0,0.05);
  z-index:2147483642;
  display:flex;flex-direction:column;overflow:hidden;
  opacity:0;pointer-events:none;
  transition:transform .36s cubic-bezier(.34,1.3,.64,1),opacity .22s ease;
}
#ama6-dialog.open{transform:translate(-50%,-50%) scale(1);opacity:1;pointer-events:all;}

/* Search bar */
#ama6-search-wrap{
  display:flex;align-items:center;gap:12px;
  padding:18px 22px;
  border-bottom:1.5px solid #f2f1f8;
  flex-shrink:0;
}
#ama6-search-icon{display:flex;align-items:center;flex-shrink:0;}
#ama6-search-input{
  flex:1;border:none;outline:none;
  font-size:17px;font-weight:500;
  color:#111;background:transparent;
  caret-color:rgba(${A},1);line-height:1.4;
  font-family:'DM Sans',sans-serif;
}
#ama6-search-input::placeholder{color:#c0bfd0;font-weight:400;}
#ama6-search-clear{
  width:26px;height:26px;border-radius:8px;border:none;
  background:#f3f3f5;color:#999;font-size:12px;cursor:pointer;
  display:none;align-items:center;justify-content:center;transition:all .14s;flex-shrink:0;
}
#ama6-search-clear:hover{background:#e8e8ec;color:#333;}
#ama6-search-clear.vis{display:flex;}
#ama6-kbd{
  padding:3px 10px;border-radius:7px;
  background:#f7f7f9;border:1px solid #e8e8ec;
  font-size:11px;color:#bbb;font-family:'DM Mono',monospace;
  letter-spacing:.04em;flex-shrink:0;white-space:nowrap;
}

/* Dialog body */
#ama6-body{
  overflow-y:auto;flex:1;padding:4px 0 4px;
  scroll-behavior:smooth;
}
#ama6-body::-webkit-scrollbar{width:4px;}
#ama6-body::-webkit-scrollbar-thumb{background:#e4e3ee;border-radius:8px;}

/* Section label */
.ama6-sec-label{
  font-size:10px;font-weight:700;letter-spacing:.1em;
  text-transform:uppercase;color:#c0bfd0;
  padding:14px 22px 8px;display:block;
  font-family:'DM Mono',monospace;
}

/* ────────────────────────────────────────
   SUGGESTION CARDS  ✦  The new hero UI
   Each suggestion = a card row with:
    - Tinted icon tile
    - Label + tag badge
    - Arrow tile that fills on hover
──────────────────────────────────────── */
.ama6-sug-list{
  list-style:none;
  display:flex;flex-direction:column;gap:3px;
  padding:0 12px 12px;
}
.ama6-sug-item{
  display:flex;align-items:center;gap:14px;
  padding:11px 12px;
  border-radius:14px;
  cursor:pointer;
  border:1.5px solid transparent;
  transition:all .18s cubic-bezier(.2,.8,.4,1);
  position:relative;
}
.ama6-sug-item:hover{
  background:#faf9ff;
  border-color:rgba(${A},0.14);
  box-shadow:0 2px 14px rgba(${A},0.08);
  transform:translateX(3px);
}
.ama6-sug-item:focus{
  outline:2px solid rgba(${A},0.4);outline-offset:1px;
  background:#faf9ff;
}
/* Icon tile */
.ama6-sug-icon-wrap{
  width:42px;height:42px;border-radius:13px;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;font-size:19px;
  background:linear-gradient(145deg,rgba(${A},0.1),rgba(${A},0.04));
  border:1.5px solid rgba(${A},0.1);
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.9);
  transition:transform .18s,background .18s;
}
.ama6-sug-item:hover .ama6-sug-icon-wrap{
  transform:scale(1.08) rotate(-4deg);
  background:linear-gradient(145deg,rgba(${A},0.16),rgba(${A},0.08));
}
/* Text + badge */
.ama6-sug-meta{flex:1;min-width:0;}
.ama6-sug-text{
  font-size:13.5px;font-weight:600;line-height:1.3;color:#111;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.ama6-sug-tag{
  display:inline-flex;align-items:center;margin-top:4px;
  font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;
  background:rgba(${A},0.08);color:rgba(${A},0.85);
  padding:2px 8px;border-radius:20px;
  font-family:'DM Mono',monospace;
  border:1px solid rgba(${A},0.12);
}
/* Arrow tile */
.ama6-sug-arrow{
  width:30px;height:30px;border-radius:10px;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;
  font-size:13px;color:#ccc;
  background:#f5f5f7;border:1.5px solid #eee;
  transition:all .18s;
}
.ama6-sug-item:hover .ama6-sug-arrow{
  background:rgba(${A},1);border-color:rgba(${A},1);
  color:#fff;transform:translateX(2px);
}

/* Recent history rows */
.ama6-hist-list{
  list-style:none;display:flex;flex-direction:column;
  gap:2px;padding:0 12px 8px;
}
.ama6-hist-item{
  display:flex;align-items:center;gap:12px;
  padding:9px 12px;border-radius:12px;
  cursor:pointer;transition:all .15s;color:#777;
}
.ama6-hist-item:hover{background:#f7f6fc;color:#111;}
.ama6-hist-item:focus{outline:2px solid rgba(${A},0.35);outline-offset:1px;}
.ama6-hist-icon{
  width:32px;height:32px;border-radius:10px;
  display:flex;align-items:center;justify-content:center;
  font-size:13px;background:#f3f3f5;color:#aaa;flex-shrink:0;
  border:1px solid #eee;
}
.ama6-hist-text{flex:1;font-size:13px;font-weight:500;line-height:1.3;}
.ama6-hist-arrow{font-size:11px;color:#ccc;transition:color .15s;}
.ama6-hist-item:hover .ama6-hist-arrow{color:rgba(${A},1);}

/* Result count */
.ama6-result-meta{
  padding:12px 22px 4px;font-size:11.5px;color:#aaa;
  display:flex;align-items:center;gap:6px;
}
.ama6-result-meta strong{color:#555;font-weight:600;}

/* No results */
#ama6-no-results{display:none;text-align:center;padding:48px 24px;}
#ama6-no-results .nr-icon{font-size:40px;margin-bottom:14px;}
#ama6-no-results p{color:#aaa;font-size:14px;line-height:1.7;}
#ama6-no-results strong{color:#333;}
.ama6-highlight{background:rgba(${A},0.1);color:rgba(${A},1);border-radius:3px;padding:0 3px;}

/* Dialog footer */
#ama6-footer{
  padding:13px 20px;flex-shrink:0;
  border-top:1.5px solid #f2f1f8;background:#faf9fc;
  display:flex;align-items:center;justify-content:space-between;gap:14px;
}
#ama6-footer-hint{
  font-size:11px;color:#ccc;
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;
  font-family:'DM Mono',monospace;
}
#ama6-footer-hint kbd{
  padding:2px 7px;border-radius:5px;
  background:#f3f3f5;border:1px solid #e8e8ec;
  font-family:'DM Mono',monospace;font-size:10px;color:#bbb;
}
#ama6-ai-cta{
  display:flex;align-items:center;gap:8px;
  padding:10px 20px;border-radius:12px;border:none;
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.82));
  color:#fff;font-size:13px;font-weight:700;
  cursor:pointer;white-space:nowrap;flex-shrink:0;
  box-shadow:0 4px 16px rgba(${A},0.28),inset 0 1px 0 rgba(255,255,255,0.2);
  transition:all .22s cubic-bezier(.34,1.42,.64,1);
  font-family:'DM Sans',sans-serif;letter-spacing:-0.01em;
  position:relative;overflow:hidden;
}
#ama6-ai-cta::after{
  content:'';position:absolute;inset:0;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,0.18),transparent);
  transform:translateX(-100%);transition:transform .5s;
}
#ama6-ai-cta:hover{transform:translateY(-2px) scale(1.02);box-shadow:0 8px 28px rgba(${A},0.42);}
#ama6-ai-cta:hover::after{transform:translateX(100%);}
#ama6-ai-cta:active{transform:scale(.97);}
.ama6-cta-sparkle{font-size:13px;animation:ama6-sparkle 4s ease-in-out infinite;}
@keyframes ama6-sparkle{0%,100%{transform:rotate(0) scale(1);}50%{transform:rotate(20deg) scale(1.3);}}

/* ══════════════════════════════════════
   CHAT PANEL  —  light, well-padded
══════════════════════════════════════ */
#ama6-chat{
  position:fixed;right:28px;bottom:28px;
  width:400px;
  background:#fff;
  border:1px solid rgba(0,0,0,0.08);
  border-radius:24px;overflow:hidden;
  box-shadow:0 8px 48px rgba(0,0,0,0.12),0 2px 8px rgba(0,0,0,0.05);
  z-index:2147483643;
  display:flex;flex-direction:column;
  opacity:0;pointer-events:none;
  transform:translateY(20px) scale(.95);
  transform-origin:bottom right;
  transition:all .34s cubic-bezier(.34,1.36,.64,1);
  max-height:min(640px,88vh);
}
#ama6-chat.open{opacity:1;pointer-events:all;transform:translateY(0) scale(1);}

/* Chat header */
.ama6-ch-header{
  padding:18px 20px 16px;
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.82));
  display:flex;align-items:center;gap:13px;flex-shrink:0;
  position:relative;
}
.ama6-ch-header::after{
  content:'';position:absolute;bottom:0;left:0;right:0;height:1px;
  background:rgba(255,255,255,0.12);
}
.ama6-ch-avatar{
  width:44px;height:44px;border-radius:14px;flex-shrink:0;
  background:rgba(255,255,255,0.18);
  display:flex;align-items:center;justify-content:center;font-size:20px;
  border:1.5px solid rgba(255,255,255,0.28);
  box-shadow:0 4px 14px rgba(0,0,0,0.12);
}
.ama6-ch-info{flex:1;}
.ama6-ch-name{font-size:15px;font-weight:700;color:#fff;line-height:1.2;letter-spacing:-.02em;}
.ama6-ch-status{font-size:11.5px;color:rgba(255,255,255,0.72);display:flex;align-items:center;gap:5px;margin-top:3px;}
.ama6-ch-dot{width:6px;height:6px;border-radius:50%;background:#86efac;animation:ama6-blink 3s ease-in-out infinite;}
@keyframes ama6-blink{0%,100%{opacity:1;}50%{opacity:.4;}}
.ama6-ch-actions{display:flex;gap:5px;}
.ama6-ch-btn{
  width:32px;height:32px;border-radius:10px;border:none;
  background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.18);
  color:rgba(255,255,255,0.8);font-size:14px;cursor:pointer;
  display:flex;align-items:center;justify-content:center;transition:all .15s;
}
.ama6-ch-btn:hover{background:rgba(255,255,255,0.26);color:#fff;transform:scale(1.06);}

/* Messages area */
.ama6-ch-msgs{
  flex:1;overflow-y:auto;
  padding:28px 22px;
  display:flex;flex-direction:column;gap:18px;
  background:#f8f8fb;min-height:0;
}
.ama6-ch-msgs::-webkit-scrollbar{width:3px;}
.ama6-ch-msgs::-webkit-scrollbar-thumb{background:#e0dfe8;border-radius:8px;}

/* Day divider */
.ama6-ch-day{
  text-align:center;font-size:10px;color:#c0bfcf;
  font-weight:600;letter-spacing:.08em;text-transform:uppercase;
  display:flex;align-items:center;gap:10px;
  font-family:'DM Mono',monospace;
}
.ama6-ch-day::before,.ama6-ch-day::after{content:'';flex:1;height:1px;background:#eeeef2;}

/* Bubbles */
.ama6-ch-msg{display:flex;align-items:flex-end;gap:10px;max-width:88%;}
.ama6-ch-msg.ai{align-self:flex-start;}
.ama6-ch-msg.user{align-self:flex-end;flex-direction:row-reverse;}
.ama6-ch-bub-av{
  width:30px;height:30px;border-radius:10px;flex-shrink:0;
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.7));
  display:flex;align-items:center;justify-content:center;font-size:13px;
  box-shadow:0 2px 8px rgba(${A},0.22);
  align-self:flex-end;margin-bottom:20px;
}
.ama6-ch-bub{
  padding:13px 16px;border-radius:18px;
  font-size:13.5px;line-height:1.65;max-width:100%;word-break:break-word;
}
.ama6-ch-msg.ai .ama6-ch-bub{
  background:#fff;color:#1a1a2e;
  border:1.5px solid #ebebef;
  border-bottom-left-radius:5px;
  box-shadow:0 1px 5px rgba(0,0,0,0.05);
}
.ama6-ch-msg.user .ama6-ch-bub{
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.88));
  color:#fff;border-bottom-right-radius:5px;
  box-shadow:0 4px 16px rgba(${A},0.26);
}
.ama6-ch-time{
  font-size:10px;color:#c0bfcf;margin-top:5px;
  padding:0 3px;font-family:'DM Mono',monospace;
}

/* Typing indicator */
.ama6-ch-typing{display:flex;gap:5px;align-items:center;padding:3px 1px;}
.ama6-ch-typing span{
  width:7px;height:7px;border-radius:50%;
  background:rgba(${A},0.45);
  animation:ama6-type 1.4s ease-in-out infinite;
}
.ama6-ch-typing span:nth-child(2){animation-delay:.2s;}
.ama6-ch-typing span:nth-child(3){animation-delay:.4s;}
@keyframes ama6-type{0%,60%,100%{opacity:.2;transform:translateY(0) scale(.85);}30%{opacity:1;transform:translateY(-5px) scale(1);}}

/* Input area */
.ama6-ch-footer{
  padding:16px 18px 20px;
  border-top:1.5px solid #eeeef2;background:#fff;
  display:flex;flex-direction:column;gap:10px;flex-shrink:0;
}
.ama6-ch-input-row{display:flex;align-items:flex-end;gap:10px;}
.ama6-ch-input-wrap{
  flex:1;display:flex;align-items:center;
  background:#f7f7f9;border:1.5px solid #ebebef;
  border-radius:16px;padding:12px 15px;transition:all .2s;
}
.ama6-ch-input-wrap:focus-within{
  border-color:rgba(${A},0.4);background:#fff;
  box-shadow:0 0 0 3px rgba(${A},0.08);
}
.ama6-ch-input{
  flex:1;border:none;background:transparent;outline:none;
  font-size:14px;color:#1a1a2e;font-family:'DM Sans',sans-serif;
  resize:none;line-height:1.5;
}
.ama6-ch-input::placeholder{color:#c0bfd0;}
.ama6-ch-send{
  width:46px;height:46px;border-radius:14px;border:none;
  background:linear-gradient(135deg,rgba(${A},1),rgba(${A},0.85));
  color:#fff;cursor:pointer;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;
  box-shadow:0 4px 14px rgba(${A},0.28);
  transition:all .2s cubic-bezier(.34,1.56,.64,1);
}
.ama6-ch-send:hover{transform:scale(1.08) rotate(-5deg);box-shadow:0 6px 20px rgba(${A},0.42);}
.ama6-ch-send:active{transform:scale(.93);}
.ama6-ch-send:disabled{background:#e8e8ec;color:#bbb;cursor:not-allowed;transform:none;box-shadow:none;}
.ama6-ch-powered{text-align:center;font-size:10.5px;color:#c8c7d8;font-family:'DM Mono',monospace;letter-spacing:.03em;}
.ama6-ch-powered span{color:rgba(${A},0.55);font-weight:600;}

/* Quick replies */
.ama6-ch-qrs{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px;}
.ama6-ch-qr{
  padding:6px 14px;border-radius:20px;
  border:1.5px solid #e4e3ee;background:#fff;
  font-size:12px;font-weight:500;color:#777;
  cursor:pointer;transition:all .16s;font-family:'DM Sans',sans-serif;
}
.ama6-ch-qr:hover{background:rgba(${A},0.06);border-color:rgba(${A},0.25);color:rgba(${A},1);transform:translateY(-1px);}

/* Entrance animation */
@keyframes ama6-fadein{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
.ama6-ch-msg{animation:ama6-fadein .22s ease forwards;}

/* Responsive */
@media(max-width:640px){
  #ama6-dialog{width:96vw!important;max-height:86vh!important;border-radius:20px;}
  #ama6-chat{width:calc(100vw - 28px);right:14px;left:14px;max-height:75vh;}
  #ama6-floater .ama6-fl-label{display:none;}
  #ama6-floater{padding:0;width:52px;justify-content:center;}
}
`;

  /* Inject CSS */
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ══════════════════════════════════════════════════════
     BUILD DOM
  ══════════════════════════════════════════════════════ */
  const root = document.createElement("div");
  root.id = "ama6-root";

  /* Floater */
  const floater = document.createElement("button");
  floater.id = "ama6-floater";
  floater.setAttribute("aria-label","Open AI assistant");
  floater.innerHTML = `
    <div class="ama6-fl-pulse"></div>
    <div class="ama6-fl-icon">✦</div>
    <span class="ama6-fl-label">Ask AI</span>
  `;
  floater.addEventListener("click", openDialog);

  /* Backdrop */
  const backdrop = document.createElement("div");
  backdrop.id = "ama6-backdrop";
  backdrop.addEventListener("click", closeAll);

  /* Dialog */
  const dialog = document.createElement("div");
  dialog.id = "ama6-dialog";
  dialog.setAttribute("role","dialog");
  dialog.setAttribute("aria-label","Search or ask AI");
  dialog.setAttribute("aria-modal","true");

  const searchWrap = document.createElement("div");
  searchWrap.id = "ama6-search-wrap";
  searchWrap.innerHTML = `
    <div id="ama6-search-icon">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none"
           stroke="rgba(${A},0.65)" stroke-width="2.3"
           stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"/>
        <path d="M21 21l-4.35-4.35"/>
      </svg>
    </div>
    <input id="ama6-search-input" type="text"
           placeholder="${CFG.placeholder}"
           autocomplete="off" spellcheck="false"/>
    <button id="ama6-search-clear" aria-label="Clear">✕</button>
    <div id="ama6-kbd">ESC</div>
  `;

  const body = document.createElement("div");
  body.id = "ama6-body";
  const noResults = document.createElement("div");
  noResults.id = "ama6-no-results";
  noResults.innerHTML = `<div class="nr-icon">🔍</div><p>No results for <strong id="ama6-no-q"></strong>.<br>Press Enter to ask the AI directly.</p>`;
  body.appendChild(noResults);

  const footer = document.createElement("div");
  footer.id = "ama6-footer";
  footer.innerHTML = `
    <div id="ama6-footer-hint">
      <kbd>↑↓</kbd> Navigate &nbsp;·&nbsp; <kbd>↵</kbd> Select &nbsp;·&nbsp; <kbd>ESC</kbd> Close
    </div>
    <button id="ama6-ai-cta">
      <span class="ama6-cta-sparkle">✦</span>
      <span>Ask ${CFG.botName}</span>
    </button>
  `;

  dialog.append(searchWrap, body, footer);
  root.append(backdrop, dialog);

  /* Chat */
  const chat = document.createElement("div");
  chat.id = "ama6-chat";
  chat.setAttribute("role","dialog");
  chat.setAttribute("aria-label",`${CFG.siteName} AI Chat`);
  const timeStr = new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
  chat.innerHTML = `
    <div class="ama6-ch-header">
      <div class="ama6-ch-avatar">✦</div>
      <div class="ama6-ch-info">
        <div class="ama6-ch-name">${CFG.botName}</div>
        <div class="ama6-ch-status"><div class="ama6-ch-dot"></div>Online · replies instantly</div>
      </div>
      <div class="ama6-ch-actions">
        <button class="ama6-ch-btn" id="ama6-ch-min" title="Minimise" aria-label="Minimise">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>
          </svg>
        </button>
        <button class="ama6-ch-btn" id="ama6-ch-close" title="Close" aria-label="Close">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="ama6-ch-msgs" id="ama6-ch-msgs">
      <div class="ama6-ch-day">Today</div>
      <div class="ama6-ch-msg ai">
        <div class="ama6-ch-bub-av">✦</div>
        <div>
          <div class="ama6-ch-bub">Hey there 👋 I'm ${CFG.botName}, the ${CFG.siteName} assistant. What can I help you with today?</div>
          <div class="ama6-ch-qrs">
            <button class="ama6-ch-qr" data-q="How does pricing work?">💸 Pricing</button>
            <button class="ama6-ch-qr" data-q="How do I integrate?">🔌 Integrate</button>
            <button class="ama6-ch-qr" data-q="Is my data secure?">🔒 Security</button>
          </div>
          <div class="ama6-ch-time">${timeStr}</div>
        </div>
      </div>
    </div>
    <div class="ama6-ch-footer">
      <div class="ama6-ch-input-row">
        <div class="ama6-ch-input-wrap">
          <input class="ama6-ch-input" id="ama6-ch-input" type="text" placeholder="Type a message…" autocomplete="off"/>
        </div>
        <button class="ama6-ch-send" id="ama6-ch-send" aria-label="Send">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
          </svg>
        </button>
      </div>
      <div class="ama6-ch-powered">Powered by <span>${CFG.siteName} AI</span></div>
    </div>
  `;

  root.appendChild(chat);
  document.body.appendChild(root);

  /* ── Wire events ──────────────────────────────────────── */
  const inp    = document.getElementById("ama6-search-input");
  const clrBtn = document.getElementById("ama6-search-clear");
  const chMsgs = document.getElementById("ama6-ch-msgs");
  const chInp  = document.getElementById("ama6-ch-input");
  const chSend = document.getElementById("ama6-ch-send");

  inp.addEventListener("input",   onInput);
  inp.addEventListener("keydown", onKeydown);
  clrBtn.addEventListener("click",()=>{ inp.value=""; clrBtn.classList.remove("vis"); renderBody(""); inp.focus(); });
  document.getElementById("ama6-ai-cta").addEventListener("click",()=>{ closeDialog(); openChat(""); });
  document.getElementById("ama6-ch-close").addEventListener("click", closeChat);
  document.getElementById("ama6-ch-min").addEventListener("click",()=>{ closeChat(); openDialog(); });
  chSend.addEventListener("click", sendChat);
  chInp.addEventListener("keydown", e=>{ if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChat();} });
  chMsgs.addEventListener("click", e=>{
    const qr = e.target.closest(".ama6-ch-qr");
    if(qr){ chInp.value=qr.dataset.q; sendChat(); }
  });
  document.addEventListener("keydown", e=>{
    if((e.metaKey||e.ctrlKey)&&e.key==="k"){ e.preventDefault(); dialogOpen?closeDialog():openDialog(); }
    if(e.key==="Escape"){ if(chatOpen) closeChat(); else if(dialogOpen) closeAll(); }
    if(dialogOpen&&(e.key==="ArrowDown"||e.key==="ArrowUp")){ e.preventDefault(); navItems(e.key); }
  });

  /* ── Open / close ─────────────────────────────────────── */
  function openDialog(){
    if(chatOpen) closeChat();
    dialogOpen=true; backdrop.classList.add("open"); dialog.classList.add("open");
    floater.querySelector(".ama6-fl-label").textContent="Close";
    renderBody(""); setTimeout(()=>inp.focus(),80);
    dispatch("ama:toggle",{open:true});
  }
  function closeDialog(){
    dialogOpen=false; backdrop.classList.remove("open"); dialog.classList.remove("open");
    floater.querySelector(".ama6-fl-label").textContent="Ask AI";
  }
  function closeAll(){ closeDialog(); }
  function openChat(prefill){
    chatOpen=true; chat.classList.add("open");
    floater.querySelector(".ama6-fl-label").textContent="Close";
    if(prefill){ chInp.value=prefill; setTimeout(sendChat,140); }
    else setTimeout(()=>chInp.focus(),140);
    dispatch("ama:open",{});
  }
  function closeChat(){
    chatOpen=false; chat.classList.remove("open");
    floater.querySelector(".ama6-fl-label").textContent="Ask AI";
    dispatch("ama:close",{});
  }

  /* ── Search ───────────────────────────────────────────── */
  function onInput(e){
    const q=e.target.value;
    clrBtn.classList.toggle("vis",q.length>0);
    renderBody(q.trim().toLowerCase());
  }
  function onKeydown(e){
    if(e.key==="Enter"){
      const q=inp.value.trim();
      if(q){ saveHistory(q); closeDialog(); openChat(q); }
    }
  }
  function navItems(dir){
    const items=[...body.querySelectorAll(".ama6-sug-item,.ama6-hist-item")];
    if(!items.length) return;
    const focused=body.querySelector(".ama6-sug-item:focus,.ama6-hist-item:focus");
    const idx=focused?items.indexOf(focused):-1;
    const next=dir==="ArrowDown"?items[(idx+1)%items.length]:items[(idx-1+items.length)%items.length];
    next.focus();
  }

  function renderBody(q){
    body.querySelectorAll(".ama6-dyn").forEach(el=>el.remove());
    noResults.style.display="none";
    const frag=document.createDocumentFragment();

    if(!q){
      /* Recent */
      if(searchHistory.length){
        const sec=mkSection("Recent");
        const hist=document.createElement("ul");
        hist.className="ama6-hist-list";
        searchHistory.forEach(text=>{
          const li=document.createElement("li");
          li.className="ama6-hist-item"; li.setAttribute("tabindex","0");
          li.innerHTML=`<div class="ama6-hist-icon">↺</div><div class="ama6-hist-text">${esc(text)}</div><div class="ama6-hist-arrow">→</div>`;
          li.addEventListener("click",()=>{ inp.value=text; clrBtn.classList.add("vis"); renderBody(text.toLowerCase()); });
          li.addEventListener("keydown",e=>{ if(e.key==="Enter") pick(text); });
          hist.appendChild(li);
        });
        sec.appendChild(hist); frag.appendChild(sec);
      }
      /* Suggestions */
      const sec2=mkSection("Suggested");
      sec2.appendChild(buildCards(CFG.suggestions,""));
      frag.appendChild(sec2);
    } else {
      const filtered=CFG.suggestions.filter(s=>s.text.toLowerCase().includes(q));
      if(filtered.length){
        const meta=document.createElement("div");
        meta.className="ama6-dyn ama6-result-meta";
        meta.innerHTML=`<strong>${filtered.length}</strong> result${filtered.length>1?"s":""}`;
        frag.appendChild(meta);
        const sec=mkSection("");
        sec.appendChild(buildCards(filtered,q));
        frag.appendChild(sec);
      } else {
        noResults.style.display="block";
        document.getElementById("ama6-no-q").textContent=`"${q}"`;
      }
    }
    body.insertBefore(frag,noResults);
  }

  function mkSection(label){
    const w=document.createElement("div"); w.className="ama6-dyn";
    if(label){ const l=document.createElement("div"); l.className="ama6-sec-label"; l.textContent=label; w.appendChild(l); }
    return w;
  }

  /* Card-style suggestion builder */
  function buildCards(items,q){
    const ul=document.createElement("ul"); ul.className="ama6-sug-list";
    items.forEach(({icon,text,tag})=>{
      const li=document.createElement("li");
      li.className="ama6-sug-item"; li.setAttribute("tabindex","0");
      li.innerHTML=`
        <div class="ama6-sug-icon-wrap">${icon}</div>
        <div class="ama6-sug-meta">
          <div class="ama6-sug-text">${hi(esc(text),q)}</div>
          ${tag?`<div class="ama6-sug-tag">${esc(tag)}</div>`:""}
        </div>
        <div class="ama6-sug-arrow">→</div>
      `;
      li.addEventListener("click",()=>pick(text));
      li.addEventListener("keydown",e=>{ if(e.key==="Enter") pick(text); });
      ul.appendChild(li);
    });
    return ul;
  }

  function pick(text){ saveHistory(text); closeDialog(); openChat(text); }
  function saveHistory(text){
    searchHistory=[text,...searchHistory.filter(h=>h!==text)].slice(0,5);
    try{ sessionStorage.setItem("ama_hist6",JSON.stringify(searchHistory)); }catch(_){}
  }

  /* ── Chat ─────────────────────────────────────────────── */
  function sendChat(){
    if(chatBusy) return;
    const text=chInp.value.trim(); if(!text) return;
    chInp.value="";
    addUserBubble(text); chatHistory.push({role:"user",content:text});
    dispatch("ama:message",{role:"user",text}); handleAI(text);
  }
  async function handleAI(text){
    chatBusy=true; chSend.disabled=true;
    const typingEl=addTyping();
    try{
      let reply;
      if(typeof CFG.onMessage==="function") reply=await CFG.onMessage(text,[...chatHistory]);
      else{ await sleep(900+Math.random()*500); reply=getFallback(); }
      typingEl.remove(); chatHistory.push({role:"assistant",content:reply});
      addAIBubble(reply); dispatch("ama:message",{role:"assistant",text:reply});
    }catch(_){
      typingEl.remove(); addAIBubble("Sorry, something went wrong. Please try again.");
    }finally{
      chatBusy=false; chSend.disabled=false; chInp.focus();
    }
  }
  function addUserBubble(text){
    const el=document.createElement("div"); el.className="ama6-ch-msg user";
    el.innerHTML=`<div><div class="ama6-ch-bub">${esc(text)}</div><div class="ama6-ch-time">${ts()}</div></div>`;
    chMsgs.appendChild(el); scrollChat();
  }
  function addAIBubble(text){
    const el=document.createElement("div"); el.className="ama6-ch-msg ai";
    el.innerHTML=`<div class="ama6-ch-bub-av">✦</div><div><div class="ama6-ch-bub">${esc(text)}</div><div class="ama6-ch-time">${ts()}</div></div>`;
    chMsgs.appendChild(el); scrollChat();
  }
  function addTyping(){
    const el=document.createElement("div"); el.className="ama6-ch-msg ai";
    el.innerHTML=`<div class="ama6-ch-bub-av">✦</div><div><div class="ama6-ch-bub"><div class="ama6-ch-typing"><span></span><span></span><span></span></div></div></div>`;
    chMsgs.appendChild(el); scrollChat(); return el;
  }
  function scrollChat(){ chMsgs.scrollTop=chMsgs.scrollHeight; }

  /* ── Utils ────────────────────────────────────────────── */
  function ts(){ return new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}); }
  function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
  function hi(html,q){
    if(!q) return html;
    const re=new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")})`,"gi");
    return html.replace(re,'<mark class="ama6-highlight">$1</mark>');
  }
  function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
  function dispatch(name,detail){ document.dispatchEvent(new CustomEvent(name,{detail})); }

  /* ── Public API ───────────────────────────────────────── */
  window.AMA={open:openDialog,close:closeAll,openChat,prefill:(t)=>openChat(t),version:"6.0"};
  dispatch("ama:ready",{version:"6.0",siteName:CFG.siteName});
  console.log(`%c✦ AMA Widget v6.0 loaded`,"color:#6d28d9;font-weight:bold;");

})();
