(function () {
  "use strict";

  var STORAGE_KEY = "openshelfSavedBooks";
  var books = [];
  var saved = loadSaved();

  function loadSaved() {
    try {
      var value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(value) ? value : []);
    } catch (error) {
      return new Set();
    }
  }

  function saveSaved() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(saved)));
    } catch (error) {
      showToast("This browser could not save that book.");
    }
    updateSavedCounts();
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function bookId(book) {
    return String(book.id || (book.title + "|" + book.author));
  }

  function fold(value) {
    return String(value == null ? "" : value).toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/['\u2019]/g, "");
  }

  function readerUrl(book) {
    return "reader.html?id=" + encodeURIComponent(bookId(book));
  }

  function listenUrl(book) {
    return book.externalListenUrl || book.listenFileUrl || "";
  }

  function showToast(message) {
    var toast = document.querySelector(".toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () {
      toast.classList.remove("show");
    }, 2400);
  }

  function updateSavedCounts() {
    document.querySelectorAll("[data-saved-count]").forEach(function (node) {
      node.textContent = saved.size;
    });
  }

  function saveButton(book, extraClass) {
    var isSaved = saved.has(bookId(book));
    return '<button class="icon-button save-button ' + (extraClass || "") + (isSaved ? " saved" : "") +
      '" type="button" data-save-id="' + esc(bookId(book)) + '" aria-pressed="' + isSaved +
      '" aria-label="' + (isSaved ? "Remove " : "Save ") + esc(book.title) +
      (isSaved ? " from My Shelf" : " to My Shelf") + '" title="' +
      (isSaved ? "Saved to My Shelf" : "Save to My Shelf") + '">' +
      (isSaved ? "★" : "☆") + "</button>";
  }

  function card(book) {
    var listen = listenUrl(book);
    var year = book.publicationYear ? " (" + esc(book.publicationYear < 0 ? Math.abs(book.publicationYear) + " BCE" : book.publicationYear) + ")" : "";
    var genre = book.genre ? "<span>" + esc(book.genre) + "</span>" : "";
    var source = book.sourceName ? "<span>" + esc(book.sourceName) + "</span>" : "";
    var note = book.contentNote ? '<p class="content-note">' + esc(book.contentNote) + "</p>" : "";
    var license = book.licenseName || "";
    var rights = /^public domain/i.test(license)
      ? (book.rightsBasis || license)
      : [book.rightsBasis, license].filter(Boolean).join(" · ");

    return '<article class="card">' +
      '<div class="cover-button" data-details-id="' + esc(bookId(book)) + '" aria-hidden="true">' +
      '<span class="age-badge">' + esc(book.ageGroup) + "</span>" +
      (book.coverImageUrl ? '<img src="' + esc(book.coverImageUrl) + '" alt="" loading="lazy">' : "") +
      "</div>" +
      '<div class="card-body">' +
      '<h3><button class="title-button" type="button" data-details-id="' + esc(bookId(book)) + '">' +
      esc(book.title) + "</button></h3>" +
      '<p class="author">' + esc(book.author) + year + "</p>" +
      '<p class="meta"><span>' + esc(book.ageGroup) + "</span>" + genre + source + "</p>" +
      '<p class="description">' + esc(book.description) + "</p>" + note +
      '<p class="rights">' + esc(rights) + "</p>" +
      '<div class="card-actions">' +
      '<a class="read-button" href="' + esc(readerUrl(book)) + '">Read book</a>' +
      saveButton(book) +
      "</div>" +
      '<button class="details-button" type="button" data-details-id="' + esc(bookId(book)) + '">Book details' +
      (listen ? " and audio" : "") + " →</button>" +
      "</div></article>";
  }

  function findBook(id) {
    return books.find(function (book) { return bookId(book) === id; });
  }

  function refreshSaveButtons() {
    document.querySelectorAll("[data-save-id]").forEach(function (button) {
      var book = findBook(button.getAttribute("data-save-id"));
      if (!book) return;
      var isSaved = saved.has(bookId(book));
      button.classList.toggle("saved", isSaved);
      button.setAttribute("aria-pressed", String(isSaved));
      button.setAttribute("aria-label", (isSaved ? "Remove " : "Save ") + book.title +
        (isSaved ? " from My Shelf" : " to My Shelf"));
      button.title = isSaved ? "Saved to My Shelf" : "Save to My Shelf";
      button.textContent = isSaved ? "★" : "☆";
    });
  }

  function toggleSaved(id) {
    var book = findBook(id);
    if (!book) return;
    if (saved.has(id)) {
      saved.delete(id);
      showToast("Removed from My Shelf.");
    } else {
      saved.add(id);
      showToast("Saved to My Shelf in this browser.");
    }
    saveSaved();
    refreshSaveButtons();
    if (catalogState.savedOnly) {
      renderCatalog();
      var toggle = document.querySelector("#saved-toggle");
      if (toggle && document.activeElement === document.body) toggle.focus();
    }
    updateDialogSaveButton(book);
  }

  function ensureDialog() {
    var dialog = document.querySelector("#book-dialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "book-dialog";
    dialog.className = "book-dialog";
    dialog.setAttribute("aria-labelledby", "dialog-title");
    document.body.appendChild(dialog);
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", function () {
      if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
    });
    return dialog;
  }

  function fact(label, value) {
    if (!value) return "";
    return "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>";
  }

  function updateDialogSaveButton(book) {
    var button = document.querySelector("[data-dialog-save]");
    if (!button || button.getAttribute("data-dialog-save") !== bookId(book)) return;
    var isSaved = saved.has(bookId(book));
    button.textContent = isSaved ? "★ Saved to My Shelf" : "☆ Save to My Shelf";
    button.setAttribute("aria-pressed", String(isSaved));
  }

  var lastOpener = null;

  function openDetails(id, opener) {
    var book = findBook(id);
    if (!book) return;
    lastOpener = opener || document.activeElement;
    var dialog = ensureDialog();
    var listen = listenUrl(book);
    var isSaved = saved.has(bookId(book));
    var year = book.publicationYear ? " · " + (book.publicationYear < 0 ? Math.abs(book.publicationYear) + " BCE" : book.publicationYear) : "";

    dialog.innerHTML =
      '<div class="dialog-layout">' +
      '<div class="dialog-cover">' +
      (book.coverImageUrl ? '<img src="' + esc(book.coverImageUrl) + '" alt="' +
        esc(book.coverAltText || ("Cover of " + book.title)) + '">' : "") +
      "</div>" +
      '<div class="dialog-body">' +
      '<button class="dialog-close" type="button" data-close-dialog aria-label="Close book details">×</button>' +
      '<p class="eyebrow">' + esc(book.ageGroup) + esc(year) + "</p>" +
      '<h2 id="dialog-title">' + esc(book.title) + "</h2>" +
      '<p class="author">by ' + esc(book.author) + "</p>" +
      '<p class="dialog-description">' + esc(book.description) + "</p>" +
      (book.contentNote ? '<p class="content-note">' + esc(book.contentNote) + "</p>" : "") +
      '<dl class="fact-list">' +
      fact("Age group", book.ageGroup) +
      fact("Genre", book.genre) +
      fact("Source", book.sourceName) +
      fact("Rights", book.rightsBasis) +
      (book.licenseUrl ? "<div><dt>License</dt><dd><a href=\"" + esc(book.licenseUrl) + "\" target=\"_blank\" rel=\"noopener\">" + esc(book.licenseName || "View license") + "</a></dd></div>" : fact("License", book.licenseName)) +
      fact("Cover credit", book.coverSource) +
      fact("Edition", book.editionNote) +
      "</dl>" +
      '<div class="dialog-actions">' +
      '<a class="button navy" href="' + esc(readerUrl(book)) + '">Read book</a>' +
      (listen ? '<a class="button secondary" href="' + esc(listen) + '" target="_blank" rel="noopener">Listen</a>' : "") +
      (book.sourceUrl ? '<a class="button secondary" href="' + esc(book.sourceUrl) + '" target="_blank" rel="noopener">View source</a>' : "") +
      '<button class="button secondary" type="button" data-dialog-save="' + esc(bookId(book)) +
      '" aria-pressed="' + isSaved + '">' + (isSaved ? "★ Saved to My Shelf" : "☆ Save to My Shelf") + "</button>" +
      "</div>" +
      '<p class="rights">My Shelf is saved only in this browser. No account is needed.</p>' +
      "</div></div>";

    dialog.querySelector("[data-close-dialog]").addEventListener("click", function () {
      dialog.close();
    });
    dialog.querySelector("[data-dialog-save]").addEventListener("click", function () {
      toggleSaved(bookId(book));
    });

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    dialog.querySelector("[data-close-dialog]").focus();
  }

  var catalogState = {
    scope: [],
    genre: "All",
    savedOnly: false,
    limit: 60
  };

  function setupCatalog() {
    var grid = document.querySelector("#books");
    if (!grid) return;

    var pageAge = grid.getAttribute("data-age-scope") || "";
    var allowedAges = pageAge ? pageAge.split(",") : [];
    catalogState.scope = allowedAges.length
      ? books.filter(function (book) { return allowedAges.indexOf(book.ageGroup) !== -1; })
      : books.slice();

    var params = new URLSearchParams(window.location.search);
    var search = document.querySelector("#search");
    var age = document.querySelector("#age");
    var sort = document.querySelector("#sort");
    var savedToggle = document.querySelector("#saved-toggle");

    if (search && params.get("q")) search.value = params.get("q");
    if (age && params.get("age") && Array.from(age.options).some(function(o){return o.value===params.get("age");})) age.value = params.get("age");
    if (params.get("genre") && catalogState.scope.some(function(b){return b.genre===params.get("genre");})) catalogState.genre = params.get("genre");
    catalogState.savedOnly = params.get("view") === "saved";
    if (savedToggle) savedToggle.setAttribute("aria-pressed", String(catalogState.savedOnly));

    buildGenreChips();
    renderCatalog();

    [search, age, sort].forEach(function (control) {
      if (!control) return;
      control.addEventListener(control === search ? "input" : "change", function () { catalogState.limit = 60; renderCatalog(); });
    });

    if (savedToggle) {
      savedToggle.addEventListener("click", function () {
        catalogState.savedOnly = !catalogState.savedOnly;
        catalogState.limit = 60;
        savedToggle.setAttribute("aria-pressed", String(catalogState.savedOnly));
        renderCatalog();
      });
    }

    var clear = document.querySelector("#clear-filters");
    if (clear) {
      clear.addEventListener("click", function () {
        if (search) search.value = "";
        if (age) age.value = "All";
        if (sort) sort.value = "featured";
        catalogState.genre = "All";
        catalogState.savedOnly = false;
        catalogState.limit = 60;
        if (savedToggle) savedToggle.setAttribute("aria-pressed", "false");
        buildGenreChips();
        renderCatalog();
      });
    }
  }

  function buildGenreChips() {
    var holder = document.querySelector("#genre-chips");
    if (!holder) return;
    var counts = {};
    catalogState.scope.forEach(function (book) {
      if (book.genre) counts[book.genre] = (counts[book.genre] || 0) + 1;
    });
    var genres = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b);
    });

    holder.innerHTML = ["All"].concat(genres).map(function (genre) {
      var active = catalogState.genre === genre;
      return '<button class="chip' + (active ? " active" : "") + '" type="button" data-genre="' +
        esc(genre) + '" aria-pressed="' + active + '">' + esc(genre) +
        (genre === "All" ? "" : " (" + counts[genre] + ")") + "</button>";
    }).join("");

    holder.querySelectorAll("[data-genre]").forEach(function (button) {
      button.addEventListener("click", function () {
        catalogState.genre = button.getAttribute("data-genre");
        catalogState.limit = 60;
        buildGenreChips();
        renderCatalog();
      });
    });
  }

  function titleKey(book) {
    return fold(book.title).replace(/^(the|a|an) /, "");
  }

  function authorKey(book) {
    var name = String(book.author || "").split(",")[0].trim();
    var parts = name.split(/\s+/);
    return fold(parts[parts.length - 1] + " " + name);
  }

  function renderCatalog() {
    var grid = document.querySelector("#books");
    if (!grid) return;
    var search = document.querySelector("#search");
    var age = document.querySelector("#age");
    var sort = document.querySelector("#sort");
    var query = fold(search ? search.value : "").trim();
    var words = query.split(/\s+/).filter(Boolean);
    var selectedAge = age ? age.value : "All";
    var sortValue = sort ? sort.value : "featured";

    var list = catalogState.scope.filter(function (book) {
      var haystack = fold([book.title, book.author, book.genre, book.ageGroup, book.sourceName, book.description]
        .join(" "));
      return words.every(function (word) { return haystack.indexOf(word) !== -1; }) &&
        (selectedAge === "All" || book.ageGroup === selectedAge) &&
        (catalogState.genre === "All" || book.genre === catalogState.genre) &&
        (!catalogState.savedOnly || saved.has(bookId(book)));
    });

    if (sortValue === "title") {
      list.sort(function (a, b) { return titleKey(a).localeCompare(titleKey(b)); });
    } else if (sortValue === "author") {
      list.sort(function (a, b) { return authorKey(a).localeCompare(authorKey(b)); });
    } else if (sortValue === "newest") {
      list.sort(function (a, b) { return (b.publicationYear || 0) - (a.publicationYear || 0); });
    } else if (sortValue === "oldest") {
      list.sort(function (a, b) { return (a.publicationYear || 9999) - (b.publicationYear || 9999); });
    }

    var count = document.querySelector("#count");
    if (count) {
      count.innerHTML = "<strong>Showing " + list.length + " of " + catalogState.scope.length + " books</strong>" +
        (catalogState.savedOnly ? " saved in My Shelf" : "");
    }

    if (!list.length) {
      grid.innerHTML = '<div class="empty"><h3>No books match yet.</h3><p>' +
        (catalogState.savedOnly && saved.size === 0
          ? "Tap the star on any book to save it here in this browser."
          : catalogState.savedOnly && !query && selectedAge === "All" && catalogState.genre === "All"
            ? "Your saved books are on another shelf. Open the full catalog and tap My Shelf to see them all."
            : "Try a shorter search or clear the filters.") +
        '</p><button class="button" type="button" id="empty-clear">Clear filters</button></div>';
      var emptyClear = document.querySelector("#empty-clear");
      if (emptyClear) {
        emptyClear.addEventListener("click", function () {
          var clear = document.querySelector("#clear-filters");
          if (clear) clear.click();
        });
      }
      return;
    }

    var shown = list.slice(0, catalogState.limit);
    grid.innerHTML = shown.map(card).join("") +
      (list.length > shown.length
        ? '<div class="empty" style="grid-column:1/-1"><p>Showing ' + shown.length + " of " + list.length +
          ' matching books.</p><button class="button" type="button" id="show-more">Show more books</button></div>'
        : "");
    var more = document.querySelector("#show-more");
    if (more) {
      more.addEventListener("click", function () {
        catalogState.limit += 60;
        renderCatalog();
        var next = document.querySelector("#show-more");
        if (next) next.focus();
      });
    }
  }


  function syncCounts() {
    var total = books.length;
    var byAge = {}, bySource = {};
    books.forEach(function (book) {
      byAge[book.ageGroup] = (byAge[book.ageGroup] || 0) + 1;
      bySource[book.sourceName] = (bySource[book.sourceName] || 0) + 1;
    });
    var kidsTotal = (byAge.Kids || 0) + (byAge["Middle School"] || 0) + (byAge["Young Adult"] || 0);
    function fix(text) {
      return text
        .replace(/\b\d+ legally free books\b/g, total + " legally free books")
        .replace(/\b\d+ books for young readers\b/g, kidsTotal + " books for young readers")
        .replace(/\bA \d+ book shelf\b/g, "A " + kidsTotal + " book shelf")
        .replace(/\bSee all \d+ books\b/g, "See all " + total + " books")
        .replace(/\bBrowse \d+ books\b/g, "Browse " + total + " books")
        .replace(/\bshelf has \d+ books\b/g, "shelf has " + total + " books")
        .replace(/^(\s*)\d+ books(\s*)$/, "$1" + total + " books$2")
        .replace(/\b\d+ Kids books\b/g, (byAge.Kids || 0) + " Kids books")
        .replace(/\b\d+ Middle School books\b/g, (byAge["Middle School"] || 0) + " Middle School books")
        .replace(/\b\d+ Young Adult books\b/g, (byAge["Young Adult"] || 0) + " Young Adult books")
        .replace(/\b\d+ Adult books\b/g, (byAge.Adult || 0) + " Adult books");
    }
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      if (node.parentElement && node.parentElement.closest("#books, .book-row, dialog, script, style")) return;
      var fixed = fix(node.nodeValue);
      if (fixed !== node.nodeValue) node.nodeValue = fixed;
    });
    document.querySelectorAll(".stat").forEach(function (stat) {
      var label = stat.querySelector("span"), value = stat.querySelector("strong");
      if (!label || !value) return;
      var name = label.textContent.trim();
      if (name === "Books") value.textContent = total;
      else if (name.slice(-6) === " Books") value.textContent = byAge[name.slice(0, -6)] || 0;
    });
    document.querySelectorAll(".shelf-card").forEach(function (cardEl) {
      var head = cardEl.querySelector("h3"), count = cardEl.querySelector(".count");
      if (head && count) count.textContent = byAge[head.textContent.trim()] || 0;
    });
    document.querySelectorAll(".source-card").forEach(function (cardEl) {
      var head = cardEl.querySelector("h3"), count = cardEl.querySelector(".source-count");
      if (head && count) count.textContent = bySource[head.textContent.trim()] || 0;
    });
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", fix(meta.getAttribute("content") || ""));
  }

  function renderShelves() {
    document.querySelectorAll("[data-shelf]").forEach(function (holder) {
      var age = holder.getAttribute("data-shelf");
      var limit = Number(holder.getAttribute("data-limit") || 8);
      var list = books.filter(function (book) { return book.ageGroup === age; }).slice(0, limit);
      holder.innerHTML = list.map(card).join("");
    });

    document.querySelectorAll("[data-featured]").forEach(function (holder) {
      var titles = holder.getAttribute("data-featured").split("|");
      var list = titles.map(function (title) {
        return books.find(function (book) { return book.title === title; });
      }).filter(Boolean);
      holder.innerHTML = list.map(card).join("");
    });
  }

  function setupMenu() {
    var button = document.querySelector(".menu-button");
    var nav = document.querySelector(".main-nav");
    if (!button || !nav) return;
    button.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("open");
        button.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        button.setAttribute("aria-expanded", "false");
        button.focus();
      }
    });
    document.addEventListener("click", function (event) {
      if (nav.classList.contains("open") && !event.target.closest(".site-header")) {
        nav.classList.remove("open");
        button.setAttribute("aria-expanded", "false");
      }
    });
  }

  function setupReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (item) { item.classList.add("visible"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    items.forEach(function (item) { observer.observe(item); });
  }

  document.addEventListener("click", function (event) {
    var save = event.target.closest("[data-save-id]");
    if (save) {
      toggleSaved(save.getAttribute("data-save-id"));
      return;
    }
    var details = event.target.closest("[data-details-id]");
    if (details) openDetails(details.getAttribute("data-details-id"), details);
  });

  setupMenu();
  setupReveal();
  updateSavedCounts();

  fetch("books.json", { cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error("Book list did not load.");
      return response.json();
    })
    .then(function (data) {
      books = Array.isArray(data) ? data : [];
      var validIds = new Set(books.map(bookId));
      saved.forEach(function(id){ if(!validIds.has(id)) saved.delete(id); });
      saveSaved();
      syncCounts();
      renderShelves();
      setupCatalog();
      refreshSaveButtons();
    })
    .catch(function () {
      document.querySelectorAll("#books,[data-shelf],[data-featured]").forEach(function (holder) {
        holder.innerHTML = '<div class="empty"><h3>The book list did not load.</h3><p>Refresh the page and try again.</p></div>';
      });
      var count = document.querySelector("#count");
      if (count) count.textContent = "The book list did not load.";
    });
})();
