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
import { button, footer, layout } from "./layout";

export function loadingPanel() {
  return html`
    <div class="app-setup-wizard__body app-setup-wizard__loading">
      <div class="lds-ellipsis">
        <div></div>
        <div></div>
        <div></div>
        <div></div>
      </div>
    </div>
    ${footer()}
  `;
}

export function welcomePanel({ translations }) {
  return layout({
    title: translations.installWizard_welcomePanel_title,
    closeable: true,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__message">
        <h2>${translations.installWizard_welcomePanel_banner}</h2>
        <p>${translations.installWizard_welcomePanel_message}</p>
        <div class="app-setup-wizard__choices">
          <button
            type="button"
            class="jenkins-button jenkins-button--primary app-setup-wizard__choice install-recommended"
          >
            <span>
              ${translations.installWizard_welcomePanel_recommendedActionTitle}
            </span>
            <span>
              ${translations.installWizard_welcomePanel_recommendedActionDetails}
            </span>
          </button>
          <button
            type="button"
            class="jenkins-button app-setup-wizard__choice install-custom"
          >
            <span>
              ${translations.installWizard_welcomePanel_customizeActionTitle}
            </span>
            <span>
              ${translations.installWizard_welcomePanel_customizeActionDetails}
            </span>
          </button>
        </div>
      </div>
    `,
  });
}

export function offlinePanel({ translations }) {
  return layout({
    title: translations.installWizard_offline_title,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__message">
        <h2>${translations.installWizard_offline_title}</h2>
        <div>${unsafeHTML(translations.installWizard_offline_message)}</div>
        <div class="jenkins-buttons-row">
          ${button("jenkins-button--primary start-over", translations.installWizard_retry)}
          ${button("show-proxy-config", translations.installWizard_configureProxy_label)}
          ${button("skip-plugin-installs", translations.installWizard_skipPluginInstallations)}
        </div>
      </div>
    `,
  });
}

export function errorPanel({ translations, errorMessage }) {
  return layout({
    title: translations.installWizard_error_title,
    body: html`
      <div
        class="app-setup-wizard__body app-setup-wizard__message"
        id="error-message"
      >
        <h2>${translations.installWizard_error_header}</h2>
        <div class="jenkins-alert jenkins-alert-danger">${errorMessage}</div>
      </div>
    `,
    buttons: button(
      "jenkins-button--primary start-over",
      translations.installWizard_retry,
    ),
  });
}

/** @param {string} [data.message] HTML to show above the usual text */
export function completePanel({
  translations,
  message = "",
  restartRequired,
  restartSupported,
}) {
  let banner = translations.installWizard_installComplete_banner;
  let text = translations.installWizard_installComplete_message;
  let action = button(
    "jenkins-button--primary install-done",
    translations.installWizard_installComplete_finishButtonLabel,
  );
  if (restartRequired) {
    banner = translations.installWizard_installComplete_bannerRestart;
    if (restartSupported) {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredMessage;
      action = button(
        "jenkins-button--primary install-done-restart",
        translations.installWizard_installComplete_restartLabel,
      );
    } else {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredNotSupportedMessage;
      action = nothing;
    }
  }
  return layout({
    title: translations.installWizard_installComplete_title,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__message">
        <h2>${banner}</h2>
        ${unsafeHTML(message)}
        <p>${text}</p>
        <div class="jenkins-buttons-row">${action}</div>
      </div>
    `,
  });
}
