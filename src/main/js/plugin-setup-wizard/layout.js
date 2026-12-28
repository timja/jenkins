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
import { unsafeHTML } from "lit-html/directives/unsafe-html.js";
import { CLOSE } from "@/util/symbols";

export function logoUrl() {
  return `${document.head.dataset.imagesurl}/svgs/logo.svg`;
}

export function button(classes, label, disabled = false) {
  return html`
    <button
      type="button"
      class="jenkins-button ${classes}"
      ?disabled=${disabled}
    >
      ${label}
    </button>
  `;
}

/**
 * The parts that the panels of the wizard have in common.
 *
 * @param {Object} parts
 * @param {string} parts.title title in the header
 * @param {boolean} [parts.closeable] whether the header has a button to close the wizard
 * @param {TemplateResult} parts.body content of the panel
 * @param {TemplateResult|TemplateResult[]} [parts.buttons] buttons in the footer
 */
export function layout({ title, closeable = false, body, buttons = nothing }) {
  return html`
    <header class="app-setup-wizard__header">
      <div class="app-setup-wizard__logo">
        <img src=${logoUrl()} alt="" />
        <span>Jenkins</span>
      </div>
      <h1>${title}</h1>
      ${
        closeable
          ? html`
              <button
                type="button"
                class="jenkins-button jenkins-button--tertiary close"
                aria-label="Close"
              >
                ${unsafeHTML(CLOSE)}
              </button>
            `
          : nothing
      }
    </header>
    ${body} ${footer(buttons)}
  `;
}

export function footer(buttons = nothing) {
  return html`
    <footer class="app-setup-wizard__footer">
      <div class="jenkins-version">
        Jenkins ${document.body.dataset.version || ""}
      </div>
      ${buttons}
    </footer>
  `;
}
