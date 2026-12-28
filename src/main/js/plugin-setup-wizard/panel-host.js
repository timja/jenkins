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

import { render } from "lit-html";
import { keyed } from "lit-html/directives/keyed.js";
import { unsafeHTML } from "lit-html/directives/unsafe-html.js";
import jenkins from "@/util/jenkins";

const FADE_DURATION = 250;

/**
 * Shows one panel of the wizard at a time.
 *
 * A panel is a function that takes an object and returns a template of lit-html, or HTML for the panels of extensions.
 * Besides the data given to `setPanel`, the object has `translations`, `baseUrl` and `jenkinsVersion`.
 *
 * @param {HTMLElement} container the element to show panels in
 * @param {function(): Object} getTranslations returns the translations, which are empty until they have loaded
 */
export default function createPanelHost(container, getTranslations) {
  let currentPanel;
  // the panel that replaces the current one after it has faded out
  let next;

  /** Shows a panel, or updates the parts of it that differ if it is there already. */
  function show(panel, data) {
    const content = panel({
      translations: getTranslations(),
      baseUrl: jenkins.baseUrl,
      jenkinsVersion: jenkinsVersion().replace(/(\d[.][\d.]+).*/, "$1"),
      ...data,
    });
    render(
      keyed(panel, typeof content === "string" ? unsafeHTML(content) : content),
      container,
    );
  }

  function setPanel(panel, data, onComplete) {
    if (next?.panel === panel) {
      next.data = data;
      next.onComplete.push(onComplete);
      return;
    }

    const fading = next !== undefined;
    next = undefined;
    if (panel === currentPanel) {
      container
        .querySelector(".app-setup-wizard__body")
        ?.getAnimations?.()[0]
        ?.cancel();
      show(panel, data);
      loadContent(onComplete);
      return;
    }

    next = { panel, data, onComplete: [onComplete] };
    if (!fading) {
      fadeOut().then(showNext);
    }
  }

  /** Fades out the current panel, if it has anything to fade. */
  function fadeOut() {
    const body = container.querySelector(".app-setup-wizard__body");
    if (!body?.animate) {
      return Promise.resolve();
    }
    const animation = body.animate(
      { opacity: [1, 0] },
      { duration: FADE_DURATION, fill: "forwards" },
    );
    // rejects when cancelled
    return animation.finished.catch(() => {});
  }

  function showNext() {
    if (!next) {
      return;
    }
    const { panel, data, onComplete } = next;
    next = undefined;
    currentPanel = panel;
    show(panel, data);
    loadContent(() => onComplete.forEach((callback) => callback?.()));
  }

  /** Fills the elements that name a URL to load their content from. */
  function loadContent(onComplete) {
    const elements = container.querySelectorAll("[data-load-content]");
    if (elements.length === 0) {
      onComplete?.();
      return;
    }
    elements.forEach((element) => {
      jenkins.get(
        element.dataset.loadContent,
        (html) => {
          element.innerHTML = html;
          onComplete?.();
        },
        { dataType: "html" },
      );
    });
  }

  return {
    setPanel,
    /** Shows the current panel again with new data. */
    refresh: (data) => setPanel(currentPanel, data),
  };
}

function jenkinsVersion() {
  return document.body.dataset.version || "";
}
