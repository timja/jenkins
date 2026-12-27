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

import jenkins from "@/util/jenkins";
import securityConfig from "@/api/securityConfig";
import { escape } from "./html";

function framePanel({ title, message = "", frame, skip, save }) {
  return `
    <div class="modal-header">
      <h4 class="modal-title">${escape(title)}</h4>
    </div>
    <div class="modal-body">
      <div class="jumbotron welcome-panel security-panel">
        ${message}
        ${frame}
      </div>
    </div>
    <div class="modal-footer">
      ${skip}
      ${save}
    </div>`;
}

function button(classes, label, disabled = true) {
  return `<button type="button" class="btn ${classes}" ${disabled ? "disabled" : ""}>${escape(label)}</button>`;
}

function proxyPanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_configureProxy_label,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/proxy-configuration" id="setup-proxy"></iframe>`,
    skip: button(
      "btn-link install-home",
      translations.installWizard_goBack,
      false,
    ),
    save: button(
      "btn-primary save-proxy-config",
      translations.installWizard_configureProxy_save,
    ),
  });
}

function firstUserPanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_addFirstUser_title,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/setupWizardFirstUser" id="setup-first-user"></iframe>`,
    skip: button(
      "btn-link skip-first-user",
      translations.installWizard_skipFirstUser,
    ),
    save: button(
      "btn-primary save-first-user",
      translations.installWizard_saveFirstUser,
    ),
  });
}

function configureInstancePanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_addFirstUser_title,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/setupWizardConfigureInstance" id="setup-configure-instance"></iframe>`,
    skip: button(
      "btn-link skip-configure-instance",
      translations.installWizard_skipConfigureInstance,
    ),
    save: button(
      "btn-primary save-configure-instance",
      translations.installWizard_saveConfigureInstance,
    ),
  });
}

/**
 * The steps that show a form of Jenkins in a frame.
 */
export default function createForms({
  wizard,
  panels,
  showStatePanel,
  showCompletePanel,
  showError,
  getTranslations,
}) {
  let firstUserSkipped = false;

  const frame = () => wizard.querySelector("iframe[src]");
  const form = () =>
    frame().contentDocument.querySelector("form:not(.no-json)");

  function setButtonsDisabled(disabled) {
    wizard.querySelectorAll("button").forEach((button) => {
      button.disabled = disabled;
    });
  }

  function show(panel) {
    panels.setPanel(panel, {}, () => {
      frame().addEventListener("load", () => setButtonsDisabled(false));
    });
  }

  const showFirstUser = () => show(firstUserPanel);
  const showConfigureInstance = () => show(configureInstancePanel);

  /** Shows the page that the server responded with, without its header and footer. */
  function showResponse({ responseText }) {
    const main = new DOMParser()
      .parseFromString(responseText, "text/html")
      .querySelector("#main-panel");
    const page = frame().contentDocument;
    page.open();
    // The whole document is replaced, because its scripts would not run otherwise
    page.write(
      main
        ? responseText.replace(
            /(<body[^>]*>)[\s\S]*(<\/body)/,
            (match, start, end) => start + main.innerHTML + end,
          )
        : responseText,
    );
    page.close();
    setButtonsDisabled(false);
  }

  /** @param {Object} errors messages by the name of the field */
  function showFieldErrors(errors) {
    Object.entries(errors || {}).forEach(([name, message]) => {
      const row = frame()
        .contentDocument.querySelector(`[name="${CSS.escape(name)}"]`)
        ?.closest("tr");
      const error = row?.querySelector(".error-panel");
      if (error) {
        row.classList.add("has-error");
        error.textContent = message;
      }
    });
  }

  function saveFirstUser() {
    setButtonsDisabled(true);
    securityConfig.saveFirstUser(
      form(),
      (response) => {
        if (response.status === "ok") {
          showStatePanel();
        } else {
          showError(
            "Error trying to create first user: " + response.statusText,
          );
        }
      },
      showResponse,
    );
  }

  function skipFirstUser() {
    setButtonsDisabled(true);
    firstUserSkipped = true;
    jenkins.get(
      "/api/json?tree=url",
      ({ url }) => {
        // as in InstallState.ConfigureInstance.initializeState
        if (url) {
          showCompletePanel(
            getTranslations().installWizard_firstUserSkippedMessage,
          );
        } else {
          showConfigureInstance();
        }
      },
      { error: showConfigureInstance },
    );
  }

  function saveConfigureInstance() {
    setButtonsDisabled(true);
    securityConfig.saveConfigureInstance(
      form(),
      (response) => {
        if (response.status !== "ok") {
          setButtonsDisabled(false);
          showFieldErrors(response.data);
        } else if (firstUserSkipped) {
          showCompletePanel(
            getTranslations().installWizard_firstUserSkippedMessage,
          );
        } else {
          showStatePanel();
        }
      },
      showResponse,
    );
  }

  function skipConfigureInstance() {
    setButtonsDisabled(true);
    const translations = getTranslations();
    showCompletePanel(
      (firstUserSkipped
        ? translations.installWizard_firstUserSkippedMessage
        : "") + translations.installWizard_configureInstanceSkippedMessage,
    );
  }

  return {
    showFirstUser,
    showConfigureInstance,
    actions: {
      ".show-proxy-config": () => show(proxyPanel),
      ".save-proxy-config": () =>
        // tests the connection again
        securityConfig.saveProxy(form(), () => jenkins.goTo("/")),
      ".save-first-user": saveFirstUser,
      ".skip-first-user": skipFirstUser,
      ".save-configure-instance": saveConfigureInstance,
      ".skip-configure-instance": skipConfigureInstance,
      ".close": () => {
        firstUserSkipped = true;
        skipConfigureInstance();
      },
    },
  };
}
