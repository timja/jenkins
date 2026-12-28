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

import { html, nothing } from "lit-html";
import { classMap } from "lit-html/directives/class-map.js";
import { live } from "lit-html/directives/live.js";
import { unsafeHTML } from "lit-html/directives/unsafe-html.js";
import { SEARCH } from "@/util/symbols";
import { toElementId } from "@/util/html";
import { button, layout } from "./layout";

const SHOW_SELECTED = "show:selected";

function selectionPanel({ translations, categories, plugins, expanded }) {
  const all = categories.flatMap((category) => category.plugins);
  return layout({
    title: translations.installWizard_installCustom_title,
    closeable: true,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__selection">
        <nav class="categories tasks">
          ${categories.map(
            ({ category }) => html`
              <div class="task">
                <a
                  href="#${toElementId(category)}"
                  class="task-link select-category"
                >
                  ${category}
                </a>
              </div>
            `,
          )}
        </nav>
        <div class="plugins">
          <div class="app-setup-wizard__controls">
            <div class="jenkins-search">
              <div class="jenkins-search__icon">${unsafeHTML(SEARCH)}</div>
              <input
                type="search"
                name="searchbox"
                class="jenkins-input jenkins-search__input"
                autocomplete="off"
                spellcheck="false"
              />
            </div>
            ${button("jenkins-button--tertiary plugin-select-all", translations.installWizard_installCustom_selectAll)}
            ${button("jenkins-button--tertiary plugin-select-none", translations.installWizard_installCustom_selectNone)}
            ${button("jenkins-button--tertiary plugin-select-recommended", translations.installWizard_installCustom_selectRecommended)}
            <button type="button" class="jenkins-button plugin-show-selected">
              ${translations.installWizard_installCustom_selected}
              <span id="plugin-selected-info">${count(all, plugins)}</span>
            </button>
          </div>
          <div class="plugin-list">
            <p class="app-setup-wizard__hint">
              ${unsafeHTML(translations.installWizard_installCustom_pluginListDesc)}
            </p>
            ${categories.map(
              ({ category, plugins: listed }) => html`
                <h2 id=${toElementId(category)}>
                  ${category} ${count(listed, plugins)}
                </h2>
                <div class="plugins-for-category">
                  ${listed.map((plugin) => pluginRow(plugin, { translations, plugins, expanded }))}
                </div>
              `,
            )}
          </div>
        </div>
      </div>
    `,
    buttons: [
      button(
        "jenkins-button--tertiary install-home",
        translations.installWizard_goBack,
      ),
      button(
        "jenkins-button--primary install-selected",
        translations.installWizard_goInstall,
      ),
    ],
  });
}

/** How many of the given plugins are selected, such as (5/44). */
function count(listed, plugins) {
  const selected = listed.filter(({ name }) => plugins.isSelected(name));
  return `(${selected.length}/${listed.length})`;
}

function pluginRow(
  { name, title, website, excerpt },
  { translations, plugins, expanded },
) {
  const id = `chk-${name}`;
  const selected = plugins.isSelected(name);
  const dependencies = plugins.dependenciesOf(name);
  const dependenciesLabel =
    translations.installWizard_installIncomplete_dependenciesLabel;
  // keeps the classes that searching adds
  const classes = classMap({
    plugin: true,
    [toElementId(name)]: true,
    selected,
    "show-dependencies": expanded.has(name),
  });

  return html`
    <div class=${classes} id="row-${name}">
      <div class="app-setup-wizard__plugin-title">
        <span class="jenkins-checkbox">
          <input
            type="checkbox"
            id=${id}
            name=${name}
            .checked=${live(selected)}
          />
          <label for=${id} class="title">${title}</label>
        </span>
        <a
          href=${website || ""}
          target="_blank"
          class="website-link"
          rel="noopener noreferrer"
          title="${title} ${translations.installWizard_websiteLinkLabel}"
        ></a>
        ${
          dependencies.length > 0
            ? html`
                <button
                  type="button"
                  class="jenkins-button jenkins-button--tertiary toggle-dependency-list"
                  data-plugin-name=${name}
                  title="${title} ${dependenciesLabel}"
                  aria-expanded=${expanded.has(name)}
                >
                  <span>${dependencies.length}</span>
                </button>
              `
            : nothing
        }
      </div>
      <label for=${id} class="jenkins-checkbox__description description">
        ${unsafeHTML(excerpt || "")}
      </label>
      ${
        dependencies.length > 0
          ? html`
              <div class="dep-list">
                <span>${dependenciesLabel}</span>
                ${dependencies
                  .map(plugins.get)
                  .filter(Boolean)
                  .map(
                    (dependency) => html`
                      <a
                        class="dep jenkins-badge"
                        href=${dependency.website || ""}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        ${dependency.title}
                      </a>
                    `,
                  )}
              </div>
            `
          : nothing
      }
    </div>
  `;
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
    refresh();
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
