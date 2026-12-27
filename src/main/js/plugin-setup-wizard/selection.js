/*
 * The MIT License
 *
 * Copyright (c) 2026, Jenkins project contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

import { SEARCH } from "@/util/symbols";
import { escape, toElementId } from "@/util/html";

const SHOW_SELECTED = "show:selected";

function selectionPanel({ translations, categories, plugins, expanded }) {
  const all = categories.flatMap((category) => category.plugins);
  return `
    <header class="app-setup-wizard__header app-setup-wizard__header--closeable">
      <h1>${escape(translations.installWizard_installCustom_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__selection">
      <nav class="categories tasks">
        ${categories
          .map(
            ({ category }) => `
              <div class="task">
                <a href="#${toElementId(category)}" class="task-link select-category">${escape(category)}</a>
              </div>`,
          )
          .join("")}
      </nav>
      <div class="plugins">
        <div class="app-setup-wizard__controls">
          <div class="jenkins-search">
            <div class="jenkins-search__icon">${SEARCH}</div>
            <input type="search" name="searchbox" class="jenkins-input jenkins-search__input" autocomplete="off" spellcheck="false" />
          </div>
          <button type="button" class="jenkins-button jenkins-button--tertiary plugin-select-all">${escape(translations.installWizard_installCustom_selectAll)}</button>
          <button type="button" class="jenkins-button jenkins-button--tertiary plugin-select-none">${escape(translations.installWizard_installCustom_selectNone)}</button>
          <button type="button" class="jenkins-button jenkins-button--tertiary plugin-select-recommended">${escape(translations.installWizard_installCustom_selectRecommended)}</button>
          <button type="button" class="jenkins-button plugin-show-selected">
            ${escape(translations.installWizard_installCustom_selected)}
            <span id="plugin-selected-info">${count(all, plugins)}</span>
          </button>
        </div>
        <div class="plugin-list">
          <p class="app-setup-wizard__hint">${translations.installWizard_installCustom_pluginListDesc}</p>
          ${categories
            .map(
              (category) => `
                <h2 id="${toElementId(category.category)}">${escape(category.category)} ${count(category.plugins, plugins)}</h2>
                <div class="plugins-for-category">
                  ${category.plugins
                    .map((plugin) =>
                      pluginRow(plugin, { translations, plugins, expanded }),
                    )
                    .join("")}
                </div>`,
            )
            .join("")}
        </div>
      </div>
    </div>
    <footer class="app-setup-wizard__footer">
      <button type="button" class="jenkins-button jenkins-button--tertiary install-home">
        ${escape(translations.installWizard_goBack)}
      </button>
      <button type="button" class="jenkins-button jenkins-button--primary install-selected">
        ${escape(translations.installWizard_goInstall)}
      </button>
    </footer>`;
}

/** How many of the given plugins are selected, such as (5/44). */
function count(listed, plugins) {
  const selected = listed.filter(({ name }) => plugins.isSelected(name));
  return `(${selected.length}/${listed.length})`;
}

function pluginRow(plugin, { translations, plugins, expanded }) {
  const name = escape(plugin.name);
  const title = escape(plugin.title);
  const selected = plugins.isSelected(plugin.name);
  const dependencies = plugins.dependenciesOf(plugin.name);
  const dependenciesLabel = escape(
    translations.installWizard_installIncomplete_dependenciesLabel,
  );
  const classes = ["plugin", toElementId(plugin.name)];
  if (selected) {
    classes.push("selected");
  }
  if (expanded.has(plugin.name)) {
    classes.push("show-dependencies");
  }

  return `
    <div class="${classes.join(" ")}" id="row-${name}">
      <div class="app-setup-wizard__plugin-title">
        <span class="jenkins-checkbox">
          <input type="checkbox" id="chk-${name}" name="${name}" ${selected ? "checked" : ""}/>
          <label for="chk-${name}" class="title">${title}</label>
        </span>
        <a href="${escape(plugin.website)}" target="_blank" class="website-link" rel="noopener noreferrer"
           title="${title} ${escape(translations.installWizard_websiteLinkLabel)}"></a>
        ${
          dependencies.length > 0
            ? `<button type="button" class="jenkins-button jenkins-button--tertiary toggle-dependency-list" data-plugin-name="${name}"
                       title="${title} ${dependenciesLabel}" aria-expanded="${expanded.has(plugin.name)}"><span>${dependencies.length}</span></button>`
            : ""
        }
      </div>
      <label for="chk-${name}" class="jenkins-checkbox__description description">${plugin.excerpt || ""}</label>
      ${
        dependencies.length > 0
          ? `<div class="dep-list">
               <span>${dependenciesLabel}</span>
               ${dependencies
                 .map((dependency) => plugins.get(dependency))
                 .filter(Boolean)
                 .map(
                   ({ website, title }) =>
                     `<a class="dep jenkins-badge" href="${escape(website)}" rel="noopener noreferrer" target="_blank">${escape(title)}</a>`,
                 )
                 .join("")}
             </div>`
          : ""
      }
    </div>`;
}

/**
 * The step to choose which plugins to install.
 */
export default function createSelection({
  wizard,
  plugins,
  pluginManager,
  panels,
}) {
  // names of the plugins that show their dependencies
  const expanded = new Set();
  let lastSearch = "";
  // while the list scrolls to a category that was clicked, the other categories it passes aren't highlighted
  let scrollingToCategory = false;
  let scrollTimeout;

  const list = () => wizard.querySelector(".plugin-list");
  const searchBox = () => wizard.querySelector("input[name=searchbox]");
  const panelData = () => ({
    categories: plugins.categories(),
    plugins,
    expanded,
  });

  function show() {
    lastSearch = "";
    panels.setPanel(selectionPanel, panelData(), () => {
      list().addEventListener("scroll", () => {
        if (!scrollingToCategory) {
          highlightVisibleCategory();
        }
      });
      list().addEventListener("scrollend", endScrollToCategory);
    });
  }

  function select(names) {
    plugins.select(names);
    refresh();
  }

  function refresh() {
    panels.refresh(panelData());
    search(lastSearch);
  }

  function search(text) {
    const pluginList = list();
    const searching = text.length > 1;
    pluginList.classList.toggle("searching", searching);
    let firstMatch;
    pluginList.querySelectorAll(".plugins-for-category").forEach((category) => {
      let categoryMatches = false;
      category.querySelectorAll(".plugin").forEach((plugin) => {
        const match = searching && matches(plugin, text);
        plugin.classList.toggle("match", match);
        if (match) {
          categoryMatches = true;
          firstMatch ??= plugin;
        }
      });
      category.previousElementSibling.classList.toggle(
        "match",
        categoryMatches,
      );
    });
    if (firstMatch && text !== lastSearch && text !== SHOW_SELECTED) {
      pluginList.scrollTop = firstMatch.offsetTop;
    }
    lastSearch = text;
  }

  function matches(plugin, text) {
    if (text === SHOW_SELECTED) {
      return plugin.classList.contains("selected");
    }
    return Array.from(plugin.querySelectorAll(".title, .description")).some(
      (element) =>
        element.textContent.toLowerCase().includes(text.toLowerCase()),
    );
  }

  function setSearch(text) {
    searchBox().value = text;
    search(text);
  }

  function highlightVisibleCategory() {
    const { scrollTop, scrollHeight, clientHeight } = list();
    const headings = Array.from(list().querySelectorAll("h2"));
    let current = headings
      .filter((heading) => heading.offsetTop <= scrollTop + 10)
      .pop();
    if (scrollTop + clientHeight >= scrollHeight - 1) {
      current = headings[headings.length - 1];
    }
    if (!list().classList.contains("searching")) {
      highlightCategory(current?.id);
    }
  }

  function highlightCategory(id) {
    wizard.querySelectorAll(".select-category").forEach((link) => {
      const current = link.getAttribute("href") === "#" + id;
      link.classList.toggle("task-link--active", current);
      link.setAttribute("aria-current", current);
    });
  }

  function selectCategory(link) {
    setSearch("");
    const id = link.getAttribute("href").slice(1);
    highlightCategory(id);
    const target = document.getElementById(id).offsetTop;
    const { scrollTop, scrollHeight, clientHeight } = list();
    // there is no scrollend event if the list is already there
    scrollingToCategory =
      Math.abs(Math.min(target, scrollHeight - clientHeight) - scrollTop) >= 1;
    list().scrollTop = target;
    // for browsers without the scrollend event
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(endScrollToCategory, 1000);
  }

  function endScrollToCategory() {
    scrollingToCategory = false;
  }

  function toggleDependencies(button) {
    const name = button.dataset.pluginName;
    if (!expanded.delete(name)) {
      expanded.add(name);
    }
    button.setAttribute("aria-expanded", expanded.has(name));
    button
      .closest(".plugin")
      .classList.toggle("show-dependencies", expanded.has(name));
  }

  wizard.addEventListener("change", (event) => {
    if (event.target.matches(".plugin-list input[type=checkbox]")) {
      plugins.toggle(event.target.name, event.target.checked);
      refresh();
    }
  });

  const onSearch = (event) => {
    if (event.target === searchBox() && event.target.value !== lastSearch) {
      search(event.target.value);
    }
  };
  wizard.addEventListener("keyup", onSearch);
  wizard.addEventListener("input", onSearch);

  // move between the plugins with the arrow keys
  wizard.addEventListener("keydown", (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const plugin = event.target.closest(".plugin-list .plugin");
    if (!step || !plugin) {
      return;
    }
    const visible = Array.from(
      list().querySelectorAll(
        list().classList.contains("searching") ? ".plugin.match" : ".plugin",
      ),
    );
    const next = visible[visible.indexOf(plugin) + step];
    if (next) {
      event.preventDefault();
      next.querySelector("input[type=checkbox]").focus();
    }
  });

  return {
    show,
    panelData,
    actions: {
      ".toggle-dependency-list": toggleDependencies,
      ".plugin-select-all": () => select(pluginManager.pluginNames()),
      ".plugin-select-none": () => select([]),
      ".plugin-select-recommended": () =>
        select(pluginManager.recommendedPluginNames()),
      ".plugin-show-selected": () =>
        setSearch(searchBox().value === SHOW_SELECTED ? "" : SHOW_SELECTED),
      ".select-category": selectCategory,
    },
  };
}
