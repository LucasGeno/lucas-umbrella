// PROTOTYPE. ?v=a|b|c picks a line-up; ?top=x,y,z&more=p,q,r any other.
(() => {
  const BANDS = {
    nightflow: `<p class="who"><b>NightFlow</b> <span>Two prizes at Hack the Rails 2026</span></p>
        <h3><a href="/tech/writing/hack-the-rails-nightflow">Keep the night trains running</a></h3>
        <p>When a coach breaks down, it ranks three ways out, each with its cost and a check against the rules. A person makes the call. Four of us built the prototype in a day, for European Sleeper.</p>
        <p class="say__more"><a href="/tech/writing/hack-the-rails-nightflow">Read how it went</a></p>`,
    basket: `<p class="who"><b>Purchase-order autopilot</b> <span>My day job, at Lucien</span></p>
        <h3><a href="/tech/projects/lucien-po-automation">Order baskets that fill themselves</a></h3>
        <p>It checks each line of a draft order against the supplier’s prices and stock, then fills the basket in the supplier’s web shop. A buyer only has to check and confirm.</p>`,
    press: `<p class="who"><b>The Ledger</b> <span>Running since May 2026</span></p>
        <h3><a href="/news/">A daily tech and science brief</a></h3>
        <p>An AI reads about 30 news feeds and drafts it. It may only cite pages it actually fetched, and I have two hours to add a note before it goes out.</p>
        <p class="say__more"><a href="/news/">Read today’s</a> <a href="/tech/projects/the-ledger">Read how it works</a></p>`,
    farmcore: `<p class="who"><b>FarmCore</b> <span>Open source, with a live demo</span></p>
        <h3><a href="https://farmcore.farm/">When to spray a vineyard</a></h3>
        <p>It tells a vine grower when to spray, and logs it. Built in three days at the EU Agri-Hackathon 2026 with Vasiliki Tsipi and Matteo Passeri.</p>
        <p class="say__more"><a href="/tech/projects/farmcore">Read how it works</a> <a href="https://agri.lucasreed.me/">Try the demo</a></p>`,
    aslocals: `<p class="who"><b>AsLocals</b> <span>In its pilot</span></p>
        <h3><a href="https://aslocals.app/">Stay in a local’s home</a></h3>
        <p>It finds travellers a room with someone who lives there. Pick a place and dates, read about the host, and ask to stay. The host has 48 hours to answer. I build the web app.</p>`,
    importer: `<p class="who"><b>Supplier data importer</b> <span>My day job, at Lucien</span></p>
        <h3><a href="/tech/projects/lucien-importer">Supplier data for bike shops</a></h3>
        <p>Each supplier shares product data its own way, through an API or a spreadsheet. My importer loads it into Odoo, the system the shops run on, and sends only what changed.</p>`,
  };
  const ITEMS = {
    nightflow: ["Keep the night trains running", "/tech/writing/hack-the-rails-nightflow", "<b>NightFlow</b> ranks ways out when a coach breaks down. A prototype from Hack the Rails 2026, where it won two prizes."],
    autopilot: ["Order baskets that fill themselves", "/tech/projects/lucien-po-automation", "Also at Lucien. The <b>purchase-order autopilot</b> checks draft orders against suppliers’ prices and stock, then fills the basket. A buyer only has to check and confirm."],
    ledger: ["A daily tech and science brief", "/news/", "An AI drafts <b>The Ledger</b> each morning, and may only cite pages it actually fetched."],
    hereloop: ["Where to take unwanted things", "https://hereloop.lucasreed.me/", "Tell <b>hereloop</b> what you want rid of and it says where that can go, with the official source. An early prototype, for Brussels."],
    farmcore: ["When to spray a vineyard", "https://farmcore.farm/", "<b>FarmCore</b> tells a vine grower when to spray, and logs it. Open source, with a live demo."],
    aslocals: ["Stay in a local’s home", "https://aslocals.app/", "<b>AsLocals</b> finds travellers a room with someone who lives there. It is in its pilot, and I build the web app."],
    importer: ["Supplier data for bike shops", "/tech/projects/lucien-importer", "Also at Lucien. The <b>supplier data importer</b> loads each supplier’s product data into Odoo and sends only what changed."],
  };
  const V = {
    a: { label: "A  Night train first", top: "nightflow,basket,farmcore", more: "importer,aslocals,ledger" },
    b: { label: "B  Lucien first", top: "basket,aslocals,farmcore", more: "nightflow,importer,ledger" },
    c: { label: "C  Newspaper first", top: "press,aslocals,importer", more: "nightflow,autopilot,farmcore" },
  };
  const q = new URLSearchParams(location.search), v = V[q.get("v")] ? q.get("v") : "a";
  const top = (q.get("top") || V[v].top).split(","), more = (q.get("more") || V[v].more).split(",");
  document.getElementById("proto-top").outerHTML = top.map((name, i) => `<section class="band ${i % 2 ? "is-left" : "flip"} band--${name}">
      <div class="art" data-picture="${name}" aria-hidden="true"></div><div class="say">${BANDS[name]}</div></section>`).join("\n");
  document.getElementById("proto-more").innerHTML = more.map((name) => `<li data-picture="${name}"><h3><a href="${ITEMS[name][1]}">${ITEMS[name][0]}</a></h3><p>${ITEMS[name][2]}</p></li>`).join("");
  if (q.has("bare")) return;
  const bar = document.createElement("nav");
  bar.className = "proto-bar";
  bar.setAttribute("aria-label", "Prototype line-ups");
  bar.innerHTML = Object.entries(V).map(([k, { label }]) => `<a href="?v=${k}"${k === v && !q.has("top") ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  document.body.append(bar);
})();
