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
import { escape } from "@/util/html";

function framePanel({ title, frame, skip, save }) {
  return `
    <header class="app-setup-wizard__header">
      <h1>${escape(title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__form">
      ${frame}
    </div>
    <footer class="app-setup-wizard__footer">
      ${skip}
      ${save}
    </footer>`;
}

function button(classes, label, disabled = true) {
  return `<button type="button" class="jenkins-button ${classes}" ${disabled ? "disabled" : ""}>${escape(label)}</button>`;
}

function proxyPanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_configureProxy_label,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/proxy-configuration" id="setup-proxy"></iframe>`,
    skip: button(
      "jenkins-button--tertiary install-home",
      translations.installWizard_goBack,
      false,
    ),
    save: button(
      "jenkins-button--primary save-proxy-config",
      translations.installWizard_configureProxy_save,
    ),
  });
}

function firstUserPanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_addFirstUser_title,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/setupWizardFirstUser" id="setup-first-user"></iframe>`,
    skip: button(
      "jenkins-button--tertiary skip-first-user",
      translations.installWizard_skipFirstUser,
    ),
    save: button(
      "jenkins-button--primary save-first-user",
      translations.installWizard_saveFirstUser,
    ),
  });
}

function configureInstancePanel({ translations, baseUrl }) {
  return framePanel({
    title: translations.installWizard_addFirstUser_title,
    frame: `<iframe src="${escape(baseUrl())}/setupWizard/setupWizardConfigureInstance" id="setup-configure-instance"></iframe>`,
    skip: button(
      "jenkins-button--tertiary skip-configure-instance",
      translations.installWizard_skipConfigureInstance,
    ),
    save: button(
      "jenkins-button--primary save-configure-instance",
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

  /** Saves the form when pressing Enter in a field, as the button to save it is outside the frame. */
  function saveOnEnter(event) {
    if (
      event.key === "Enter" &&
      !event.isComposing &&
      event.target.matches("input:not([type=button], [type=submit])")
    ) {
      // the browser submits a form with a single field by itself
      event.preventDefault();
      wizard
        .querySelector(".app-setup-wizard__footer .jenkins-button--primary")
        .click();
    }
  }

  function enable() {
    const page = frame().contentDocument;
    page.addEventListener("keydown", saveOnEnter);
    // the browser ignores autofocus after a click in the frame, even one from before the field was there
    if (!page.activeElement || page.activeElement === page.body) {
      page.querySelector("[autofocus]")?.focus();
    }
    setButtonsDisabled(false);
  }

  function show(panel) {
    panels.setPanel(panel, {}, () => {
      frame().addEventListener("load", enable);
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
    enable();
  }

  /** @param {Object} errors messages by the name of the field */
  function showFieldErrors(errors) {
    Object.entries(errors || {}).forEach(([name, message]) => {
      const row = frame()
        .contentDocument.querySelector(`[name="${CSS.escape(name)}"]`)
        ?.closest(".jenkins-form-item");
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
