(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  function initIndex() {
    var grid = document.querySelector("[data-blog-grid]");
    if (!grid) return;

    var pageSize = parseInt(grid.getAttribute("data-page-size"), 10) || 10;
    var cards = Array.prototype.slice.call(
      grid.querySelectorAll("[data-post-card]"),
    );
    var categoryLinks = Array.prototype.slice.call(
      document.querySelectorAll("[data-category-link]"),
    );
    var prevLink = document.querySelector("[data-page-prev]");
    var nextLink = document.querySelector("[data-page-next]");
    var counter = document.querySelector("[data-page-counter]");
    var state = { category: null, page: 1 };

    function readState() {
      var params = new URLSearchParams(window.location.search);
      state.category = params.get("category");
      state.page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
    }

    function href(page, category) {
      var params = new URLSearchParams();
      if (page > 1) params.set("page", String(page));
      if (category) params.set("category", category);
      var query = params.toString();
      return query ? "/blog/?" + query : "/blog/";
    }

    function apply() {
      var filtered = cards.filter(function (card) {
        return (
          !state.category ||
          card.getAttribute("data-category") === state.category
        );
      });
      var totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      var page = Math.min(state.page, totalPages);
      var start = (page - 1) * pageSize;

      cards.forEach(function (card) {
        var index = filtered.indexOf(card);
        card.hidden =
          index === -1 || index < start || index >= start + pageSize;
      });

      if (counter) counter.textContent = page + " / " + totalPages;

      categoryLinks.forEach(function (link) {
        var value = link.getAttribute("data-category-link") || "";
        var active = value === (state.category || "");
        link.classList.toggle("border-teal-500", active);
        link.classList.toggle("text-teal-200", active);
        link.classList.toggle("border-[var(--line)]", !active);
        link.classList.toggle("text-[#9da29b]", !active);
      });

      if (prevLink) {
        prevLink.hidden = page <= 1;
        prevLink.setAttribute("href", href(page - 1, state.category));
      }
      if (nextLink) {
        nextLink.hidden = page >= totalPages;
        nextLink.setAttribute("href", href(page + 1, state.category));
      }
    }

    function navigate(category, page) {
      state.category = category;
      state.page = page;
      apply();
      var target = href(page, category);
      if (window.location.pathname + window.location.search !== target) {
        window.history.pushState({}, "", target);
      }
      window.scrollTo({ top: 0 });
    }

    categoryLinks.forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        navigate(link.getAttribute("data-category-link") || null, 1);
      });
    });

    [prevLink, nextLink].forEach(function (link) {
      if (!link) return;
      link.addEventListener("click", function (event) {
        event.preventDefault();
        var page = state.page + (link === nextLink ? 1 : -1);
        navigate(state.category, Math.max(1, page));
      });
    });

    window.addEventListener("popstate", function () {
      readState();
      apply();
    });

    readState();
    apply();
  }

  function initCopyButtons() {
    var buttons = document.querySelectorAll("[data-copy-link]");
    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener("click", function () {
        var value = button.getAttribute("data-copy-link");
        if (!value || !navigator.clipboard) return;
        navigator.clipboard.writeText(value).catch(function () {});
        var label = button.getAttribute("data-copy-label") || button.textContent;
        button.textContent = "Ссылка скопирована";
        window.setTimeout(function () {
          button.textContent = label;
        }, 2000);
      });
    });
  }

  onReady(function () {
    initIndex();
    initCopyButtons();
  });
})();
