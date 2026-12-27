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

import { escape } from "./html";

export function loadingPanel() {
  return `<div class="loader"></div>`;
}

export function welcomePanel({ translations }) {
  return `
    <div class="modal-header closeable">
      <h4 class="modal-title">${escape(translations.installWizard_welcomePanel_title)}</h4>
    </div>
    <div class="modal-body setup-wizard-heading">
      <div class="jumbotron welcome-panel">
        <h1>${escape(translations.installWizard_welcomePanel_banner)}</h1>
        <p>${escape(translations.installWizard_welcomePanel_message)}</p>
        <p class="button-set">
          <a class="btn btn-primary btn-lg btn-huge install-recommended" href="#" role="button">
            <b>${escape(translations.installWizard_welcomePanel_recommendedActionTitle)}</b>
            <sub>${escape(translations.installWizard_welcomePanel_recommendedActionDetails)}</sub>
          </a>
          <a class="btn btn-default btn-lg btn-huge install-custom" href="#" role="button">
            <b>${escape(translations.installWizard_welcomePanel_customizeActionTitle)}</b>
            <sub>${escape(translations.installWizard_welcomePanel_customizeActionDetails)}</sub>
          </a>
        </p>
      </div>
    </div>`;
}

export function offlinePanel({ translations }) {
  const title = escape(translations.installWizard_offline_title);
  return `
    <div class="modal-header">
      <h4 class="modal-title">${title}</h4>
    </div>
    <div class="modal-body">
      <div class="jumbotron welcome-panel offline">
        <h1>${title}</h1>
        <p>${translations.installWizard_offline_message}</p>
        <p>
          <button type="button" class="btn btn-primary show-proxy-config">${escape(translations.installWizard_configureProxy_label)}</button>
          <button type="button" class="btn btn-primary skip-plugin-installs">${escape(translations.installWizard_skipPluginInstallations)}</button>
        </p>
      </div>
    </div>`;
}

export function errorPanel({ translations, errorMessage }) {
  return `
    <div class="modal-header">
      <h4 class="modal-title">${escape(translations.installWizard_error_title)}</h4>
    </div>
    <div class="modal-body">
      <div class="container error-container" id="error-message">
        <h1>${escape(translations.installWizard_error_header)}</h1>
        <div class="alert alert-danger fade in">${escape(errorMessage)}</div>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-primary start-over">
        ${escape(translations.installWizard_retry)}
      </button>
    </div>`;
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
    <button type="button" class="btn btn-primary install-done">
      ${escape(translations.installWizard_installComplete_finishButtonLabel)}
    </button>`;
  if (restartRequired) {
    banner = translations.installWizard_installComplete_bannerRestart;
    if (restartSupported) {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredMessage;
      button = `
        <button type="button" class="btn btn-primary install-done-restart">
          ${escape(translations.installWizard_installComplete_restartLabel)}
        </button>`;
    } else {
      text =
        translations.installWizard_installComplete_installComplete_restartRequiredNotSupportedMessage;
      button = "";
    }
  }
  return `
    <div class="modal-header">
      <h4 class="modal-title">${escape(translations.installWizard_installComplete_title)}</h4>
    </div>
    <div class="modal-body">
      <div class="jumbotron welcome-panel success-panel">
        <h1>${escape(banner)}</h1>
        ${message}
        <p>${escape(text)}</p>
        ${button}
      </div>
    </div>`;
}
