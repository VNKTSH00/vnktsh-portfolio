// ===========================================================
// vnktsh.com — the table guide (on-device chat)
//
// A small question-and-answer guide that lives in the page. It is NOT an AI
// model and it talks to no server: every answer below is written out by hand
// and picked by matching the visitor's words against keywords, in their own
// browser. Nothing they type is sent, stored or logged (no cookies, no
// localStorage), which keeps it inside what the privacy policy promises.
//
// To teach it something new, add an entry to TOPICS. To keep it honest, update
// the entries whenever an app or the site changes (README → "The table guide").
//
// Answer markup: plain text, with [label](path) links. A path with no scheme is
// relative to the site's root, so the same answer works on every page.
// ===========================================================
(function () {
  'use strict';
  if (window.__tableGuide) return;
  window.__tableGuide = true;

  // The site root, worked out from where this script was loaded.
  const self = document.currentScript;
  const ROOT = self && self.src ? self.src.replace(/js\/chat\.js.*$/, '') : '/';

  /* ---------------------------------------------------------
     What the guide knows
     k: keywords. A phrase (with a space) counts if it appears
        anywhere in the question; a single word counts if a word
        in the question starts with it. Longer matches score more.
     a: the answer, one string per paragraph.
     f: follow-up topic ids shown as buttons under the answer.
  --------------------------------------------------------- */
  const TOPICS = {
    hello: {
      k: ['hello', 'hi', 'hey', 'hiya', 'good morning', 'good evening', 'namaste', 'vanakkam', 'howdy'],
      a: ["Hello, and pull up a chair. I'm the guide to this site: I can tell you about the apps, why they're free, what happens to your data, and how to reach Venkatesh about a project."],
      f: ['apps', 'free', 'hire', 'privacy'],
    },
    what_are_you: {
      k: ['who are you', 'what are you', 'are you ai', 'are you a bot', 'are you real', 'are you human', 'chatbot', 'chat bot', 'robot', 'gpt', 'claude', 'language model', 'llm', 'how do you work', 'how does this chat'],
      a: [
        "I'm a small guide, not an AI model and not a person. Every answer I give was written by hand, and I pick the one that fits your words. All of it happens in your browser: nothing you type here is sent anywhere or kept.",
        "That also means I only know this site. For anything else, [Venkatesh is happy to hear from you](contact.html).",
      ],
      f: ['apps', 'privacy', 'contact'],
    },
    who: {
      k: ['venkatesh', 'who is', 'who made', 'who built', 'who are the', 'about you', 'about him', 'the developer', 'the maker', 'creator', 'behind this', 'author', 'owner', 'vnktsh'],
      a: [
        "Venkatesh builds apps for himself first, small things that fix a problem he actually has, and then hands them to anyone else with the same problem. He cares about clean interfaces, software that opens instantly, and finishing what he starts.",
        "He works full time as a consultant, so everything here is made after hours. That's part of why it's given away instead of sold. [More about him](about.html).",
      ],
      f: ['why_free', 'ai', 'hire'],
    },
    apps: {
      k: ['apps', 'app', 'what have you made', 'what do you make', 'what do you build', 'projects', 'portfolio', 'products', 'software', 'work', 'what can i', 'list', 'everything', 'overview', 'menu'],
      a: [
        "Five things are on the table right now:",
        "• [MoneyBook](apps/money-book/index.html): a personal finance tracker\n• [Marginalia](apps/marginalia/index.html): a few good quotes through the day, in English and Tamil\n• [NetSpeed](apps/netspeed/index.html): live internet speed in your status bar\n• [PDF Editor Lite](apps/pdf-editor/index.html): the few things you need to do to a PDF\n• [Beam](apps/beam/index.html): send files between two nearby devices, browser to browser",
        "All free, no ads, nothing collected. [See them side by side](apps.html).",
      ],
      f: ['moneybook', 'marginalia', 'netspeed', 'pdf', 'beam'],
    },
    moneybook: {
      k: ['moneybook', 'money book', 'finance', 'expense', 'expenses', 'budget', 'budgets', 'spending', 'money', 'tracker', 'personal finance', 'ledger', 'account book'],
      a: [
        "MoneyBook is a personal finance tracker: log what you spend in about ten seconds, set budgets, and see where the month went. It works offline, keeps your data on your device, and can export to CSV, Excel or PDF. It's free, with every feature included.",
        "It's for Android, Mac and Windows, and it runs in the browser too. On iPhone you save it to your Home Screen as a web app. [Everything it does](apps/money-book/index.html).",
      ],
      f: ['install', 'iphone', 'privacy', 'free'],
    },
    marginalia: {
      k: ['marginalia', 'quote', 'quotes', 'quotation', 'tirukkural', 'kural', 'thirukkural', 'philosopher', 'poet', 'poetry', 'reading', 'notification quotes'],
      a: [
        "Marginalia sends you a quote as a notification at the times you choose, from the writers you choose: philosophers, novelists, poets and classical Tamil, starting with the Tirukkural. 5,903 quotes are built in, so it never needs the internet.",
        "It's for Android, Mac and Windows, and there's a browser version too. [See Marginalia](apps/marginalia/index.html), or [open it now](marginalia/index.html).",
      ],
      f: ['tamil', 'install', 'web_apps'],
    },
    tamil: {
      k: ['tamil', 'தமிழ்', 'language', 'languages', 'english'],
      a: ["Marginalia works in English, Tamil, or both. Kurals from the Tirukkural come with a plain reading underneath, and long Tamil songs open onto every line. The site's design also borrows from Tamil homes: the pattern behind each page's opening is a pulli kolam, the one drawn in rice flour to welcome whoever arrives."],
      f: ['marginalia', 'why_free'],
    },
    netspeed: {
      k: ['netspeed', 'net speed', 'internet speed', 'network speed', 'speed', 'status bar', 'menu bar', 'bandwidth', 'battery', 'widget', 'download speed', 'upload'],
      a: [
        "NetSpeed puts your live download and upload speed in the Android status bar, or the Mac menu bar, so you can see at a glance whether anything is actually arriving. On Android it also tells you what time your battery will run out at the pace you're going, and there's a home screen widget with a battery graph.",
        "It's a tiny download, never uses data itself, and there's no iPhone or Windows version. [See NetSpeed](apps/netspeed/index.html).",
      ],
      f: ['install', 'iphone', 'privacy'],
    },
    pdf: {
      k: ['pdf', 'pdf editor', 'editor', 'merge', 'word to pdf', 'docx', 'document', 'documents', 'pages', 'reorder', 'sign', 'signature', 'highlight', 'photos to pdf'],
      a: [
        "PDF Editor Lite does the few things most people need: put pages in order, add or remove them, write on them, and turn Word files and photos into one PDF. Your files are never uploaded; the work happens on your own device, and the browser version needs no sign-up.",
        "It can't change words that are already printed in a PDF. [Open it in your browser](pdf/index.html) or [read more](apps/pdf-editor/index.html).",
      ],
      f: ['web_apps', 'privacy', 'install'],
    },
    beam: {
      k: ['beam', 'send file', 'send files', 'share file', 'share files', 'transfer', 'airdrop', 'peer to peer', 'p2p', 'webrtc', 'nearby'],
      a: [
        "Beam sends files of any size between two nearby devices on the same Wi-Fi, straight from one browser to the other, with nothing to install and nothing going through a server. One device makes a code, the other joins.",
        "It's still being set up and can't pair devices yet, so check [its page](apps/beam/index.html) for when it's ready.",
      ],
      f: ['privacy', 'web_apps'],
    },
    web_apps: {
      k: ['browser', 'in my browser', 'web version', 'web app', 'online', 'no install', 'nothing to install', 'use now', 'try it', 'try first', 'open now', 'without installing'],
      a: [
        "Some of the apps run right in your browser, with nothing to install and no sign-up: [PDF Editor Lite](pdf/index.html), [Marginalia](marginalia/index.html) and MoneyBook (a web version is linked from its page). Beam works in the browser too, once it's ready.",
        "[Use now](use/index.html) has them all in one place.",
      ],
      f: ['install', 'apps'],
    },
    free: {
      k: ['free', 'cost', 'costs', 'price', 'pricing', 'how much', 'pay', 'paid', 'payment', 'subscription', 'premium', 'pro version', 'trial', 'upgrade', 'in-app', 'purchase', 'buy', 'money for', 'charge', 'charges', 'fee'],
      a: [
        "Every app is free: no price, no subscription, no ads, no premium tier, no trial that runs out. Everything is included and it stays that way. [The whole idea is here](about.html).",
        "Separately, Venkatesh does take paid projects for businesses. That's a different thing from the apps. [Work with him](index.html#bookings).",
      ],
      f: ['why_free', 'tip', 'hire'],
    },
    why_free: {
      k: ['why free', 'why is it free', 'why give', 'why do you give', 'business model', 'catch', 'whats the catch', "what's the catch", 'hospitality', 'sous', 'philosophy', 'idea', 'manifesto', 'how do you make money', 'make money', 'motivation', 'why'],
      a: [
        "Because a meal you cook for friends doesn't come with a bill, and Venkatesh doesn't think software has to either. He'd rather a hundred people actually use something he made than ten pay for it. There's no business model waiting to switch on.",
        "What he'd like back is your reaction: what worked, what annoyed you, what should exist. [Read the idea](about.html) or [tell him what you thought](contact.html).",
      ],
      f: ['tip', 'contact', 'ai'],
    },
    tip: {
      k: ['donate', 'donation', 'tip', 'tips', 'support you', 'support the', 'sponsor', 'buy you a coffee', 'coffee', 'patreon', 'contribute'],
      a: ["There's no tip jar and no donations, and that's on purpose. If an app did something useful for you, the best thing you can do is [say so](contact.html), or pass it on to someone else who'd get some use out of it."],
      f: ['why_free', 'contact'],
    },
    privacy: {
      k: ['privacy', 'private', 'data', 'collect', 'collected', 'collects', 'track', 'tracking', 'tracker', 'trackers', 'analytics', 'telemetry', 'cookie', 'cookies', 'gdpr', 'safe', 'secure', 'security', 'personal information', 'sell my', 'spy', 'sees my', 'upload', 'uploaded', 'account', 'accounts', 'sign up', 'sign-up', 'login', 'log in'],
      a: [
        "None of the apps sends Venkatesh anything: no accounts, no tracking, no analytics, and what you save stays on your own device.",
        "The website itself is a bit different, and the policy says so plainly: the companies that serve it (GitHub and Cloudflare) see your IP address and which pages you open, Cloudflare counts visits and sets two cookies on the ordinary pages, and the contact form goes through a form service that keeps a copy. This guide adds nothing to that, since it runs entirely in your browser.",
        "[The website's privacy policy](privacy/index.html) has the details, and each app has its own.",
      ],
      f: ['contact_form', 'install', 'apps'],
    },
    contact_form: {
      k: ['contact form', 'form', 'message you', 'what happens to my message', 'web3forms'],
      a: ["The contact form sends your name, email, topic and message to a service called Web3Forms, which passes them to Venkatesh's inbox and keeps its own copy for a while. [Exactly what happens](privacy/index.html#form). If you'd rather not use it, there's [an email address](mailto:support@vnktsh.com) too."],
      f: ['contact', 'privacy'],
    },
    install: {
      k: ['install', 'installing', 'download', 'downloads', 'apk', 'dmg', 'setup', 'play store', 'google play', 'app store', 'sideload', 'unknown source', 'unknown sources', 'play protect', 'warning', 'unrecognised', 'unrecognized', 'gatekeeper', 'smartscreen', 'not safe', 'virus', 'malware', 'trust'],
      a: [
        "For now the apps install straight from their own pages rather than from an app store, so your phone or computer may show a warning because the developer isn't one it knows. Each app's page walks you through exactly what you'll see and why it's safe, with checksums for the files.",
        "Pick an app and look for \"Take a copy\" on its page: [MoneyBook](apps/money-book/index.html), [Marginalia](apps/marginalia/index.html), [NetSpeed](apps/netspeed/index.html), [PDF Editor Lite](apps/pdf-editor/index.html).",
      ],
      f: ['iphone', 'mac_windows', 'web_apps'],
    },
    iphone: {
      k: ['iphone', 'ios', 'ipad', 'apple phone', 'apple'],
      a: [
        "There's no iPhone app store version yet. For MoneyBook you open the web version in Safari and add it to your Home Screen, and it then works like an app. [PDF Editor Lite](pdf/index.html) and [Marginalia](marginalia/index.html) run in the browser too.",
        "NetSpeed can't work on iPhone at all, because iOS doesn't let apps draw in the status bar. [Why](apps/netspeed/index.html).",
      ],
      f: ['web_apps', 'install'],
    },
    mac_windows: {
      k: ['mac', 'macos', 'macbook', 'windows', 'pc', 'laptop', 'desktop', 'computer', 'linux', 'android'],
      a: [
        "Platforms differ by app. MoneyBook, Marginalia and PDF Editor Lite are on Android, Mac and Windows (and in the browser). NetSpeed is on Android and Mac only. Beam runs in any modern browser.",
        "[Every app and its downloads](apps.html).",
      ],
      f: ['install', 'web_apps'],
    },
    hire: {
      k: ['hire', 'hiring', 'freelance', 'freelancer', 'commission', 'custom', 'project', 'projects for', 'quote for', 'quotation', 'estimate', 'rate', 'rates', 'available', 'availability', 'job', 'role', 'full-time', 'full time', 'resume', 'cv', 'recruit', 'work with', 'work for', 'build me', 'build for me', 'my business', 'my company', 'my startup', 'agency', 'consult'],
      a: [
        "Yes. The apps are free, but Venkatesh also takes on paid projects: websites, web apps and mobile apps for businesses, made with the same care. He's open to full-time roles too.",
        "The quickest way is the [contact form](contact.html) (pick \"A paid project, or a role you're hiring for\") or [LinkedIn](https://www.linkedin.com/in/venkateshkathirvel/). Tell him what you're building and who it's for.",
      ],
      f: ['web_design', 'mobile', 'contact'],
    },
    web_design: {
      k: ['website', 'websites', 'web design', 'web developer', 'web development', 'landing page', 'small business', 'seo', 'responsive', 'accessibility', 'accessible', 'fast site', 'wordpress', 'wix', 'template', 'templates'],
      a: [
        "Sites are designed around what they have to say and built by hand: no templates, no page-builder. They're phone-first, fast on a slow connection, readable by everyone, search-friendly, and handed over as plain files with no lock-in. This site is the sample.",
        "[What he builds for the web](web.html), and [how this site was made](web/this-site/index.html).",
      ],
      f: ['hire', 'tech'],
    },
    mobile: {
      k: ['mobile app', 'mobile apps', 'flutter', 'cross platform', 'cross-platform', 'android app', 'ios app', 'app development', 'build an app', 'app idea', 'idea', 'ideas', 'request', 'suggest', 'suggestion', 'feature request'],
      a: [
        "Mobile and desktop apps get built once and shipped to Android, Mac, Windows and the web, working offline with data that stays on the device. Marginalia is the proof.",
        "Got an idea? If you're solving a problem with a spreadsheet and ten open tabs, [tell him](contact.html). That's exactly how MoneyBook started.",
      ],
      f: ['hire', 'contact'],
    },
    tech: {
      k: ['tech', 'stack', 'built with', 'how was this site', 'how is this site', 'how was it made', "how it's made", 'how its made', 'how are they made', 'code', 'framework', 'html', 'css', 'javascript', 'react', 'open source', 'open-source', 'source code', 'github', 'repo', 'repository', 'technology', 'technologies', 'skills'],
      a: [
        "This site is plain HTML, CSS and JavaScript: no framework, no build step, self-hosted fonts, and every release tagged so any version can be restored. The apps are mostly Flutter, one codebase for every platform.",
        "The source isn't public, so these aren't open-source apps. They're openly given, which is a different thing. Every app and the site have a \"How it's made\" page, like [this one](web/this-site/index.html).",
      ],
      f: ['ai', 'web_design'],
    },
    ai: {
      k: ['ai', 'made with ai', 'ai made', 'ai built', 'ai generated', 'ai-generated', 'written by ai', 'vibe', 'artificial intelligence', 'copilot', 'chatgpt', 'sous-chef', 'sous chef', 'did you write', 'did he write', 'who wrote the code', 'machine learning'],
      a: [
        "Venkatesh says it plainly: AI is his sous-chef. It helps chop the vegetables and prep the kitchen, but the recipe, the flavour and the final dish are his. He directs the design and the feel, and AI helps turn that into working apps. He isn't pretending he wrote every line from scratch.",
        "[His own words](about.html).",
      ],
      f: ['tech', 'who'],
    },
    visuals: {
      k: ['visuals', 'vnktsh_visuals', 'reel', 'reels', 'shorts', 'video', 'videos', 'film', 'films', 'animation reel', 'content creation', 'content', 'instagram', 'insta', 'youtube', 'channel', 'blender', 'unreal', 'unreal engine', '3d', 'orchestrator', 'agent', 'agents'],
      a: [
        "vnktsh_visuals is Venkatesh's channel for short films: philosophy, Tamil verses and motivation, each under a minute, plus some 3D made in Blender and Unreal Engine. It's on [Instagram](https://www.instagram.com/vnktsh_visuals/) and [YouTube](https://www.youtube.com/@vnktsh_visuals).",
        "They're made with AI, and the page says how: an orchestrator hands the work to a writer, a sound maker, an animator and a checker, while he approves the script and decides what gets posted. [See the films and how they're made](visuals/index.html).",
      ],
      f: ['ai', 'hobbies', 'contact'],
    },
    theme: {
      k: ['dark mode', 'dark', 'night', 'moonlight', 'moon', 'light mode', 'theme', 'breeze', 'animation', 'animations', 'motion', 'reduce motion', 'leaves', 'colours', 'colors'],
      a: ["The two switches in the menu bar at the top of every page are for you: **Moonlight** turns the site to its night-time palette (it follows your device until you choose), and **Breeze** turns off the drifting leaves, light and page fades if you'd rather have stillness."],
      f: ['web_design', 'apps'],
    },
    updates: {
      k: ['update', 'updates', 'updated', 'version', 'versions', 'latest', 'new', 'whats new', "what's new", 'changelog', 'release', 'releases', 'roadmap', 'coming soon', 'next', 'future', 'abandoned', 'maintained', 'maintenance', 'bug fixes'],
      a: [
        "Every app gets real versioned updates, and each release of the site is tagged too, so it isn't an abandoned side project. The newest version number of each app is on its page, and [the site's own version](version.json) is public.",
        "More apps will show up when they're actually finished.",
      ],
      f: ['apps', 'bug'],
    },
    bug: {
      k: ['bug', 'bugs', 'broken', 'not working', "doesn't work", 'doesnt work', 'crash', 'crashes', 'problem', 'issue', 'issues', 'error', 'help', 'support', 'stuck', 'feedback', 'complaint', 'report', 'wrong'],
      a: ["Sorry something's off. Please [tell Venkatesh](contact.html) and pick \"An issue or bug I ran into\": which app, which device, and what happened. Being told is half the reason he does this. For a quick question you can also write to [support@vnktsh.com](mailto:support@vnktsh.com)."],
      f: ['contact', 'install'],
    },
    contact: {
      k: ['contact', 'email', 'e-mail', 'mail', 'reach', 'get in touch', 'talk to', 'speak to', 'message', 'linkedin', 'social', 'socials', 'twitter', 'say hello', 'phone', 'number', 'call', 'whatsapp', 'address', 'where are you', 'location', 'based', 'timezone'],
      a: [
        "The best way is the [contact form](contact.html), which Venkatesh reads himself. You can also email [support@vnktsh.com](mailto:support@vnktsh.com) or find him on [LinkedIn](https://www.linkedin.com/in/venkateshkathirvel/).",
        "There's no phone number or public address.",
      ],
      f: ['contact_form', 'hire'],
    },
    hobbies: {
      k: ['hobby', 'hobbies', 'photography', 'photo', 'camera', 'hiking', 'hike', 'trek', 'outdoors', 'travel', 'free time', 'personal', 'day job', 'job'],
      a: ["Outside the code, Venkatesh enjoys photography, and he's happiest outdoors: hikes, new trails and places he hasn't been before. By day he works full time as a consultant, and everything on this site gets made after hours. [About him](about.html)."],
      f: ['who', 'hire'],
    },
    thanks: {
      k: ['thanks', 'thank you', 'thx', 'cheers', 'great', 'awesome', 'nice', 'cool', 'perfect', 'wonderful', 'love it', 'bye', 'goodbye', 'see you'],
      a: ["You're welcome. If something on the table helped you, the nicest thing you can do is [say so](contact.html). Come back any time."],
      f: ['apps', 'contact'],
    },
  };

  // Words that matched on their own say nothing ("work", "new"): they need company.
  const WEAK = new Set(['work', 'new', 'job', 'list', 'help', 'why', 'app', 'apps', 'data', 'code', 'mail', 'idea', 'great', 'nice', 'cool', 'hi', 'hey', 'pc', 'dark', 'moon', 'photo', 'document', 'documents', 'pages', 'account', 'accounts', 'message', 'report', 'problem', 'issue', 'wrong', 'rate', 'custom', 'project', 'language', 'speed', 'money', 'speed', 'number', 'address', 'based', 'free time', 'update', 'next', 'future', 'version', 'versions', 'setup', 'form', 'editor', 'sign', 'reading', 'personal', 'warning', 'trust', 'safe', 'secure', 'upload', 'transfer', 'mobile app']);

  const STARTERS = ['apps', 'free', 'privacy', 'hire', 'contact'];
  const LABELS = {
    hello: 'Say hello', what_are_you: 'What are you?', who: 'Who is Venkatesh?', apps: 'What apps are there?',
    moneybook: 'MoneyBook', marginalia: 'Marginalia', netspeed: 'NetSpeed', pdf: 'PDF Editor Lite', beam: 'Beam',
    web_apps: 'Use one in my browser', free: 'Is it really free?', why_free: 'Why is it free?', tip: 'Can I donate?',
    privacy: 'What about my data?', contact_form: 'The contact form', install: 'How do I install one?',
    iphone: 'On iPhone?', mac_windows: 'Mac, Windows, Android?', hire: 'Can I hire Venkatesh?',
    web_design: 'Websites', mobile: 'Mobile apps', tech: 'How is it made?', ai: 'Is it made with AI?',
    theme: 'Moonlight & Breeze', updates: 'Updates', bug: 'Report a problem', contact: 'Contact Venkatesh',
    hobbies: 'Outside the code', tamil: 'Tamil', visuals: 'Reels & films',
  };

  /* ---------------------------------------------------------
     Matching
  --------------------------------------------------------- */
  const norm = (s) =>
    s.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}'\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

  function score(text, words, topic) {
    let total = 0;
    let strong = false;
    for (const key of topic.k) {
      const kw = norm(key);
      let hit = false;
      if (kw.includes(' ')) {
        hit = (' ' + text + ' ').includes(' ' + kw + ' ');
      } else if (kw.length <= 3) {
        hit = words.includes(kw);
      } else {
        // allow a longer form of the keyword: "apps" and "installing" both count for "app" and "install"
        hit = words.some((w) => w === kw || w.startsWith(kw));
      }
      if (!hit) continue;
      const weak = WEAK.has(kw);
      const pts = kw.includes(' ') ? 3 + kw.split(' ').length : weak ? 1 : 2.5;
      total += pts;
      if (!weak) strong = true;
    }
    return { total, strong };
  }

  function answerFor(question) {
    const text = norm(question);
    const words = text.split(' ').filter(Boolean);
    if (!words.length) return null;
    let best = null;
    let bestScore = 0;
    for (const [id, topic] of Object.entries(TOPICS)) {
      const s = score(text, words, topic);
      // A topic needs at least one specific word, or two weak ones agreeing.
      // (A one- or two-word message like "hi" or "pricing?" gets the benefit of the doubt.)
      if (!s.strong && s.total < (words.length <= 2 ? 1 : 2)) continue;
      if (s.total > bestScore) {
        bestScore = s.total;
        best = id;
      }
    }
    return best;
  }

  /* ---------------------------------------------------------
     Interface
  --------------------------------------------------------- */
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // [label](target) and **bold** → DOM, never innerHTML.
  function write(parent, str) {
    const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
    let last = 0;
    let m;
    while ((m = re.exec(str))) {
      if (m.index > last) parent.append(document.createTextNode(str.slice(last, m.index)));
      if (m[3] != null) {
        parent.append(el('strong', null, m[3]));
      } else {
        const a = el('a', null, m[1]);
        const t = m[2];
        if (/^(https?:|mailto:)/.test(t)) {
          a.href = t;
          if (t.startsWith('http')) a.rel = 'noopener';
        } else {
          a.href = ROOT + t;
        }
        parent.append(a);
      }
      last = re.lastIndex;
    }
    if (last < str.length) parent.append(document.createTextNode(str.slice(last)));
  }

  function build() {
    const launcher = el('button', 'tg-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'tg-panel');
    launcher.setAttribute('aria-label', 'Ask the table guide');
    launcher.innerHTML =
      '<svg class="tg-ico-chat" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 17H10l-4.5 3.6V17H4a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 4 5.5Z"/></svg>' +
      '<svg class="tg-ico-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
      '<span class="tg-launcher-label">Ask</span>';

    const panel = el('section', 'tg-panel');
    panel.id = 'tg-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Table guide');

    const head = el('header', 'tg-head');
    const title = el('div', 'tg-title');
    title.append(el('strong', null, 'The table guide'), el('span', null, 'Answers from this site. Runs in your browser; nothing is sent.'));
    const close = el('button', 'tg-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close the guide');
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    head.append(title, close);

    const log = el('div', 'tg-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'polite');
    log.setAttribute('aria-label', 'Conversation');
    log.tabIndex = 0;

    const form = el('form', 'tg-form');
    form.autocomplete = 'off';
    const label = el('label', 'tg-sr', 'Ask a question');
    label.htmlFor = 'tg-input';
    const input = el('input', 'tg-input');
    input.id = 'tg-input';
    input.type = 'text';
    input.maxLength = 300;
    input.placeholder = 'Ask about the apps, privacy…';
    const send = el('button', 'tg-send', 'Ask');
    send.type = 'submit';
    form.append(label, input, send);

    panel.append(head, log, form);
    document.body.append(launcher, panel);

    let started = false;
    let chipRow = null;

    const scroll = () => { log.scrollTop = log.scrollHeight; };
    // Show the question and the top of its answer, so a long reply is read from its first line.
    const scrollTo = (row) => {
      log.scrollTop += row.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
    };

    function bubble(who, build) {
      const row = el('div', 'tg-msg tg-' + who);
      const body = el('div', 'tg-bubble');
      build(body);
      row.append(body);
      log.append(row);
      return row;
    }

    function clearChips() {
      if (chipRow) { chipRow.remove(); chipRow = null; }
    }

    function showChips(ids) {
      clearChips();
      const list = ids.filter((id) => TOPICS[id]);
      if (!list.length) return;
      chipRow = el('div', 'tg-chips');
      chipRow.setAttribute('role', 'group');
      chipRow.setAttribute('aria-label', 'Suggested questions');
      list.forEach((id) => {
        const b = el('button', 'tg-chip', LABELS[id] || id);
        b.type = 'button';
        b.addEventListener('click', () => ask(LABELS[id] || id, id));
        chipRow.append(b);
      });
      log.append(chipRow);
    }

    function reply(id) {
      const t = TOPICS[id];
      bubble('bot', (b) => t.a.forEach((p) => {
        const para = el('p');
        p.split('\n').forEach((line, i) => {
          if (i) para.append(document.createElement('br'));
          write(para, line);
        });
        b.append(para);
      }));
      showChips(t.f || STARTERS);
    }

    function fallback() {
      bubble('bot', (b) => {
        const p = el('p');
        write(p, "I'm only a small guide, and I didn't catch that one. I know about the apps, why they're free, privacy, and working with Venkatesh. For anything else, [write to him](contact.html) and he'll answer himself.");
        b.append(p);
      });
      showChips(STARTERS);
    }

    function ask(text, forcedId) {
      const q = text.trim();
      if (!q) return;
      clearChips();
      const mine = bubble('me', (b) => b.append(document.createTextNode(q)));
      const id = forcedId || answerFor(q);
      // A beat of thinking time reads as a person; none under reduced motion.
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const go = () => { id ? reply(id) : fallback(); scrollTo(mine); };
      scroll();
      calm ? go() : setTimeout(go, 280);
    }

    function start() {
      if (started) return;
      started = true;
      reply('hello');
    }

    function open(focus) {
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('tg-open'));
      launcher.classList.add('tg-active');
      launcher.setAttribute('aria-expanded', 'true');
      launcher.setAttribute('aria-label', 'Close the guide');
      start();
      scroll();
      if (focus) input.focus();
    }

    function shut(returnFocus) {
      panel.classList.remove('tg-open');
      launcher.classList.remove('tg-active');
      launcher.setAttribute('aria-expanded', 'false');
      launcher.setAttribute('aria-label', 'Ask the table guide');
      setTimeout(() => { if (!panel.classList.contains('tg-open')) panel.hidden = true; }, 200);
      if (returnFocus) launcher.focus();
    }

    launcher.addEventListener('click', () => (panel.hidden || !panel.classList.contains('tg-open') ? open(true) : shut(false)));
    close.addEventListener('click', () => shut(true));
    panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(true); } });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      ask(v);
    });
  }

  function init() {
    // The stylesheet is loaded from here so each page needs only the one script tag.
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = ROOT + 'css/chat.css?v=1';
    document.head.append(link);
    build();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
