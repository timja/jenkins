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

import { escape } from "@/util/html";

export function loadingPanel() {
  return `<div class="app-setup-wizard__body app-setup-wizard__loading"><div class="lds-ellipsis"><div></div><div></div><div></div><div></div></div></div>`;
}

export function welcomePanel({ translations }) {
  return `
    <header class="app-setup-wizard__header app-setup-wizard__header--closeable">
      <h1>${escape(translations.installWizard_welcomePanel_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message">
      <h2>${escape(translations.installWizard_welcomePanel_banner)}</h2>
      <p>${escape(translations.installWizard_welcomePanel_message)}</p>
      <div class="app-setup-wizard__choices">
        <button type="button" class="jenkins-button jenkins-button--primary app-setup-wizard__choice install-recommended">
          <span>${escape(translations.installWizard_welcomePanel_recommendedActionTitle)}</span>
          <span>${escape(translations.installWizard_welcomePanel_recommendedActionDetails)}</span>
        </button>
        <button type="button" class="jenkins-button app-setup-wizard__choice install-custom">
          <span>${escape(translations.installWizard_welcomePanel_customizeActionTitle)}</span>
          <span>${escape(translations.installWizard_welcomePanel_customizeActionDetails)}</span>
        </button>
      </div>
    </div>`;
}

export function offlinePanel({ translations }) {
  const title = escape(translations.installWizard_offline_title);
  return `
    <header class="app-setup-wizard__header">
      <h1>${title}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message">
      <h2>${title}</h2>
      <div>${translations.installWizard_offline_message}</div>
      <div class="jenkins-buttons-row">
        <button type="button" class="jenkins-button jenkins-button--primary start-over">${escape(translations.installWizard_retry)}</button>
        <button type="button" class="jenkins-button show-proxy-config">${escape(translations.installWizard_configureProxy_label)}</button>
        <button type="button" class="jenkins-button skip-plugin-installs">${escape(translations.installWizard_skipPluginInstallations)}</button>
      </div>
    </div>`;
}

export function errorPanel({ translations, errorMessage }) {
  return `
    <header class="app-setup-wizard__header">
      <h1>${escape(translations.installWizard_error_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message" id="error-message">
      <h2>${escape(translations.installWizard_error_header)}</h2>
      <div class="jenkins-alert jenkins-alert-danger">${escape(errorMessage)}</div>
    </div>
    <footer class="app-setup-wizard__footer">
      <button type="button" class="jenkins-button jenkins-button--primary start-over">
        ${escape(translations.installWizard_retry)}
      </button>
    </footer>`;
}

export function completePanel({
  translations,
  message = "",
  restartRequired,
  restartSupported,
}) {
  let banner = translations.installWizard_installComplete_banner;
  let text = translations.installWizard_installComplete_message;
  let button = `
    <button type="button" class="jenkins-button jenkins-button--primary install-done">
      ${escape(translations.installWizard_installComplete_finishButtonLabel)}
    </button>`;
  if (restartRequired) {
    banner = translations.installWizard_installComplete_bannerRestart;
    if (restartSupported) {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredMessage;
      button = `
        <button type="button" class="jenkins-button jenkins-button--primary install-done-restart">
          ${escape(translations.installWizard_installComplete_restartLabel)}
        </button>`;
    } else {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredNotSupportedMessage;
      button = "";
    }
  }
  return `
    <header class="app-setup-wizard__header">
      <h1>${escape(translations.installWizard_installComplete_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message">
      <h2>${escape(banner)}</h2>
      ${message}
      <p>${escape(text)}</p>
      <div class="jenkins-buttons-row">${button}</div>
    </div>`;
}
