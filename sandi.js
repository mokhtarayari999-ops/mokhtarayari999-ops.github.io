var extracted = "";
var currentSkill = "reply";
var modelList = new Array();
var recognition = null;
var OPEN_TAG = String.fromCharCode(91, 91);
var CLOSE_TAG = String.fromCharCode(93, 93);

var prompts = {
  reply: "أنت مساعد تقني تونسي. حلل الصورة أو النص وأعطني: 1. 🇹🇳 الترجمة بالدارجة التونسية. 2. 🧠 الشرح التقني. 3. 💬 الرد الانجليزي المقترح بين علامتي " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "Your reply" + CLOSE_TAG,
  post: "أنت خبير تسويق SaaS. اكتب منشوراً بالانجليزية لـ X أو Reddit لتطبيقات مختار العياري (TradeGuard Pro, MobileFix Pro, PromptVault Pro بسعر 19$ على Gumroad). اشرح بالدارجة التونسية أولاً ثم ضع البوست الانجليزي بين " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "Your post" + CLOSE_TAG,
  code: "أنت مهندس برمجيات Capacitor. اشرح المشكلة بالدارجة التونسية باختصار، ثم ضع الكود الكامل النظيف والمصحح بين " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "Clean code" + CLOSE_TAG,
  idea: "استخرج من النقاش أو الصورة فكرة تطبيق Capacitor يعمل Offline يباع بـ 19$ على Gumroad. اشرحها بالدارجة التونسية ثم ضع الوصف الانجليزي بين " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "English pitch" + CLOSE_TAG,
  gumroad: "أنت خبير مبيعات رقمية على Gumroad. اكتب صفحة بيع احترافية بالانجليزية (Headline, Problem, Solution, Key Features, Call to Action) لمنتج رقمي بسعر 19$. اشرح الاستراتيجية بالدارجة التونسية أولاً ثم ضع صفحة البيع الكاملة بين " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "Gumroad Sales Copy" + CLOSE_TAG,
  prompt: "أنت مهندس أوامر ذكاء اصطناعي (Prompt Engineer). حوّل فكرة المستخدم إلى Mega-Prompt احترافي ومفصل باللغة الانجليزية. اشرح الفائدة بالدارجة التونسية أولاً ثم ضع البرومبت الكامل بين " + OPEN_TAG + " و " + CLOSE_TAG + " هكذا: " + OPEN_TAG + "Mega Prompt" + CLOSE_TAG
};

function notify(msg) {
  document.getElementById("resultCard").classList.remove("hidden");
  document.getElementById("codeBoxSection").classList.add("hidden");
  document.getElementById("outputText").innerText = msg;
}

window.addEventListener("DOMContentLoaded", function() {
  var k = localStorage.getItem("gemini_api_key");
  if (k) {
    document.getElementById("apiKeyInput").value = k;
    document.getElementById("keyCard").classList.add("hidden");
  }
});

function toggleKeyCard() {
  document.getElementById("keyCard").classList.toggle("hidden");
}

function setSkill(s, el) {
  currentSkill = s;
  document.querySelectorAll(".skill-btn").forEach(function(b) { b.classList.remove("active"); });
  el.classList.add("active");
}

function saveKey() {
  var k = document.getElementById("apiKeyInput").value.replace(/[^\x21-\x7E]/g, "");
  if (!k) {
    notify("⚠️ الخانة فارغة! الصق مفتاح AIzaSy أولاً.");
    return;
  }
  localStorage.setItem("gemini_api_key", k);
  modelList = new Array();
  document.getElementById("keyCard").classList.add("hidden");
  notify("✅ تم حفظ المفتاح بنجاح! اكتب أمرك واضغط نفّذ المهارة الآن.");
}

function previewImg(input) {
  if (input.files && input.files.item(0)) {
    var reader = new FileReader();
    reader.onload = function(e) {
      document.getElementById("imgThumb").src = e.target.result;
      document.getElementById("previewWrap").style.display = "flex";
    };
    reader.readAsDataURL(input.files.item(0));
  }
}

function removeImg() {
  document.getElementById("imageInput").value = "";
  document.getElementById("previewWrap").style.display = "none";
}

async function pasteTxt() {
  try {
    document.getElementById("textInput").value = await navigator.clipboard.readText();
  } catch (e) {
    notify("⚠️ المتصفح منع اللصق التلقائي، اضغط مطولاً داخل المربع واعمل Coller.");
  }
}

function toggleVoice() {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    notify("⚠️ متصفحك لا يدعم الإدخال الصوتي.");
    return;
  }
  var btn = document.getElementById("micBtn");
  if (recognition) {
    recognition.stop();
    recognition = null;
    btn.classList.remove("recording");
    return;
  }
  recognition = new SR();
  recognition.lang = "ar-TN";
  btn.classList.add("recording");
  recognition.onresult = function(e) {
    var t = document.getElementById("textInput");
    var spoken = e.results.item(0).item(0).transcript;
    t.value += (t.value ? " " : "") + spoken;
  };
  recognition.onend = function() {
    btn.classList.remove("recording");
    recognition = null;
  };
  recognition.start();
}

function clearAll() {
  document.getElementById("textInput").value = "";
  removeImg();
  document.getElementById("resultCard").classList.add("hidden");
}

function saveToHistory(skill, explanation, codeText) {
  var raw = localStorage.getItem("sandi_hist");
  var hist = raw ? JSON.parse(raw) : new Array();
  var now = new Date();
  var timeStr = now.getHours().toString().padStart(2, "0") + ":" + now.getMinutes().toString().padStart(2, "0");
  hist.unshift({ time: timeStr, skill: skill, explanation: explanation, codeText: codeText });
  if (hist.length > 5) hist.pop();
  localStorage.setItem("sandi_hist", JSON.stringify(hist));
}

function toggleHistory() {
  var card = document.getElementById("historyCard");
  card.classList.toggle("hidden");
  if (!card.classList.contains("hidden")) {
    var raw = localStorage.getItem("sandi_hist");
    var hist = raw ? JSON.parse(raw) : new Array();
    var list = document.getElementById("historyList");
    list.innerHTML = hist.length ? "" : "ما فماش سجل محفوظ حالياً.";
    hist.forEach(function(h) {
      var div = document.createElement("div");
      div.className = "history-item";
      div.innerHTML = "<b>" + h.time + " - " + h.skill.toUpperCase() + "</b>: " + h.explanation.slice(0, 60) + "...";
      div.onclick = function() {
        document.getElementById("resultCard").classList.remove("hidden");
        document.getElementById("outputText").innerText = h.explanation;
        if (h.codeText) {
          extracted = h.codeText;
          document.getElementById("extractedBox").innerText = h.codeText;
          document.getElementById("codeBoxSection").classList.remove("hidden");
        } else {
          document.getElementById("codeBoxSection").classList.add("hidden");
        }
        card.classList.add("hidden");
      };
      list.appendChild(div);
    });
  }
}

function clearHistory() {
  localStorage.removeItem("sandi_hist");
  toggleHistory();
}

function toB64(f) {
  return new Promise(function(res, rej) {
    var r = new FileReader();
    r.onload = function() { res(r.result.split(",").at(1)); };
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}

function getBaseUrl() {
  var d = new Array("g","o","o","g","l","e","a","p","i","s").join("");
  return "https://" + "generativelanguage." + d + ".com/v1beta/";
}

async function getModels(key) {
  if (modelList.length) return modelList;
  var res = await fetch(getBaseUrl() + "models?key=" + encodeURIComponent(key));
  var data = await res.json();
  if (data.error) throw new Error(data.error.message);
  var modelsArr = data.models || new Array();
  var all = modelsArr.filter(function(m) {
    return m.supportedGenerationMethods &&
      m.supportedGenerationMethods.indexOf("generateContent") !== -1 &&
      m.name.indexOf("tts") === -1 &&
      m.name.indexOf("audio") === -1 &&
      m.name.indexOf("image") === -1 &&
      m.name.indexOf("embedding") === -1 &&
      m.name.indexOf("thinking") === -1;
  }).map(function(m) { return m.name; });

  var lite = all.filter(function(n) { return n.indexOf("lite") !== -1; });
  var flash = all.filter(function(n) { return n.indexOf("flash") !== -1 && n.indexOf("lite") === -1; });
  var rest = all.filter(function(n) { return n.indexOf("flash") === -1; });
  modelList = lite.concat(flash, rest);
  return modelList;
}

async function runSandi() {
  var key = (localStorage.getItem("gemini_api_key") || "").replace(/[^\x21-\x7E]/g, "");
  if (!key) {
    document.getElementById("keyCard").classList.remove("hidden");
    notify("⚠️ حط مفتاح Gemini API في الخانة الفوق واضغط (حفظ وإخفاء) أولاً!");
    return;
  }
  var f = document.getElementById("imageInput");
  var txt = document.getElementById("textInput").value.trim();
  if (!f.files.length && !txt) {
    notify("⚠️ اختار صورة أو اكتب نص في المربع أولاً!");
    return;
  }

  var btn = document.getElementById("analyzeBtn");
  var out = document.getElementById("outputText");
  var boxSec = document.getElementById("codeBoxSection");

  btn.disabled = true;
  btn.innerText = "⏳ جاري التنفيذ بأقصى سرعة...";
  document.getElementById("resultCard").classList.remove("hidden");
  boxSec.classList.add("hidden");
  out.innerText = "جاري الاتصال بأسرع سيرفر...";

  var parts = new Array();
  parts.push({ text: prompts[currentSkill] });
  if (txt) parts.push({ text: txt });
  if (f.files.length > 0) {
    var fileObj = f.files.item(0);
    var b64Data = await toB64(fileObj);
    parts.push({ inline_data: { mime_type: fileObj.type, data: b64Data } });
  }

  try {
    var models = await getModels(key);
    var rep = "";
    var lastErr = "";
    for (var i = 0; i < models.length; i++) {
      var m = models.at(i);
      try {
        var res = await fetch(getBaseUrl() + m + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: new Array({ parts: parts }) })
        });
        var data = await res.json();
        if (data.error) { lastErr = data.error.message; continue; }
        rep = data.candidates.at(0).content.parts.at(0).text;
        break;
      } catch (e) {
        lastErr = e.message;
      }
    }
    if (!rep) throw new Error(lastErr || "السيرفر مشغول لحظياً، اضغط مرة أخرى");

    var startIdx = rep.indexOf(OPEN_TAG);
    var endIdx = rep.lastIndexOf(CLOSE_TAG);
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      extracted = rep.slice(startIdx + 2, endIdx).trim();
      out.innerText = (rep.slice(0, startIdx) + rep.slice(endIdx + 2)).trim();
