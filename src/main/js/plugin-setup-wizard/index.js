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

import { html, render } from "lit-html";
import jenkins from "@/util/jenkins";
import pluginManager from "@/api/pluginManager";
import createForms from "./forms";
import createInstallation from "./installation";
import { logoUrl } from "./layout";
import createPanelHost from "./panel-host";
import {
  completePanel,
  errorPanel,
  loadingPanel,
  offlinePanel,
  welcomePanel,
} from "./panels";
import createPlugins from "./plugins";
import createSelection from "./selection";

const RESTART_POLL_INTERVAL = 1000;

/**
 * The wizard that sets up Jenkins when it runs for the first time.
 *
 * @param {HTMLElement} parent the element to add the wizard to
 */
export default function createPluginSetupWizard(parent) {
  render(
    html`
      <div class="plugin-setup-wizard app-setup-wizard">
        <div class="app-setup-wizard__dialog">
          <div class="app-branding app-setup-wizard__branding">
            <div class="app-branding__conic">
              <img src=${logoUrl()} alt="" />
            </div>
          </div>
          <div class="app-setup-wizard__content"></div>
        </div>
      </div>
    `,
    parent,
  );
  const wizard = parent.querySelector(".plugin-setup-wizard");

  let translations = {};
  const getTranslations = () => translations;
  const panels = createPanelHost(
    wizard.querySelector(".app-setup-wizard__content"),
    getTranslations,
  );
  const plugins = createPlugins();

  function showError(errorMessage) {
    panels.setPanel(errorPanel, { errorMessage });
  }

  /**
   * Wraps a callback of the plugin manager, which reports errors through `this`, to show the error instead.
   */
  function guard(success) {
    return function (...args) {
      if (!this?.isError) {
        // HtmlUnit doesn't support spread syntax in calls
        success.apply(null, args);
      } else if (!this.errorMessage || this.errorMessage === "timeout") {
        showError(translations.installWizard_error_connection);
      } else {
        showError(
          `${translations.installWizard_error_message} ${this.errorMessage}`,
        );
      }
    };
  }

  function loadPlugins(onComplete) {
    plugins.load(guard, onComplete, () =>
      showError(translations.installWizard_error_updateSite),
    );
  }

  /** Shows the panel for an install state, by default the one that Jenkins is in. */
  function showStatePanel(state) {
    if (!state) {
      pluginManager.installStatus(guard((data) => showStatePanel(data.state)));
      return;
    }
    (stateHandlers[state] || stateHandlers.DEFAULT)();
  }

  /** @param {string} [message] HTML to show above the usual text */
  function showCompletePanel(message) {
    pluginManager.getRestartStatus((restartStatus) => {
      panels.setPanel(completePanel, { ...restartStatus, message });
    });
  }

  const selection = createSelection({ wizard, plugins, pluginManager, panels });
  const installation = createInstallation({
    wizard,
    plugins,
    pluginManager,
    panels,
    guard,
    showStatePanel,
  });
  const forms = createForms({
    wizard,
    panels,
    showStatePanel,
    showCompletePanel,
    showError,
    getTranslations,
  });

  // by the name of the InstallState
  const stateHandlers = {
    DEFAULT: () =>
      panels.setPanel(welcomePanel, {}, () =>
        wizard.querySelector(".install-recommended").focus(),
      ),
    CREATE_ADMIN_USER: forms.showFirstUser,
    CONFIGURE_INSTANCE: forms.showConfigureInstance,
    RUNNING: () => showCompletePanel(),
    INITIAL_SETUP_COMPLETED: () => showCompletePanel(),
    INITIAL_PLUGINS_INSTALLING: installation.showProgress,
  };

  function restart() {
    pluginManager.restartJenkins(() => {
      panels.setPanel(loadingPanel);
      waitForRestart();
    });
  }

  function waitForRestart() {
    pluginManager.getRestartStatus(function (status) {
      if (!this.isError && !status.restartRequired) {
        jenkins.goTo("/");
      } else if (this.isError || status.restartSupported) {
        setTimeout(waitForRestart, RESTART_POLL_INTERVAL);
      } else {
        showError(translations.installWizard_error_restartNotSupported);
      }
    });
  }

  // what clicking an element does, by its selector; called with the element
  const actions = {
    ...selection.actions,
    ...installation.actions,
    ...forms.actions,
    ".install-recommended": () =>
      loadPlugins(() =>
        installation.install(pluginManager.recommendedPluginNames()),
      ),
    ".install-custom": () => loadPlugins(selection.show),
    ".install-selected": () => installation.install(plugins.selected),
    ".skip-plugin-installs": () => installation.install([]),
    ".install-home": () => showStatePanel(),
    ".install-done": () =>
      pluginManager.completeInstall(guard(() => jenkins.goTo("/"))),
    ".install-done-restart": restart,
    ".start-over": () => jenkins.goTo("/"),
  };

  wizard.addEventListener("click", (event) => {
    Object.entries(actions).forEach(([selector, action]) => {
      const element = event.target.closest(selector);
      if (element && wizard.contains(element)) {
        event.preventDefault();
        action.call(element, element, event);
      }
    });
  });

  function applyExtensions() {
    const translationOverrides = [];
    (window.setupWizardExtensions || []).forEach((extension) =>
      extension({
        wizard,
        jenkins,
        pluginManager,
        setPanel: panels.setPanel,
        addActions: (added) => Object.assign(actions, added),
        addStateHandlers: (added) => Object.assign(stateHandlers, added),
        translationOverride: (override) => translationOverrides.push(override),
        setSelectedPluginNames: plugins.select,
        showStatePanel,
        installPlugins: installation.install,
        pluginSelectionPanelData: selection.panelData,
        loadPluginCategories: (onComplete) => loadPlugins(onComplete),
      }),
    );
    return translationOverrides;
  }

  /** Shows the step that Jenkins is at, which is not the first one if the page was reloaded. */
  function start() {
    pluginManager.installStatus(
      guard(({ jobs, state }) => {
        if (jobs.length > 0) {
          loadPlugins(() => {
            installation.attach(jobs);
            showStatePanel(state);
          });
          return;
        }
        pluginManager.incompleteInstallStatus(
          guard((statuses) => {
            if (Object.keys(statuses).length > 0) {
              loadPlugins(() => installation.showIncomplete(statuses));
            } else {
              showStatePanel();
            }
          }),
        );
      }),
    );
  }

  // the page isn't blank while the translations load and the connection is tested
  panels.setPanel(loadingPanel);
  const translationOverrides = applyExtensions();

  jenkins.loadTranslations("jenkins.install.pluginSetupWizard", (loaded) => {
    translations = loaded;
    translationOverrides.forEach((override) => override(translations));

    jenkins.testConnectivity(
      window.defaultUpdateSiteId,
      guard((isConnected, isFatal, errorMessage) => {
        if (!isConnected) {
          if (isFatal) {
            console.error(
              "Failed to check the connection to the default update site: " +
                errorMessage,
            );
          }
          panels.setPanel(offlinePanel);
          return;
        }
        pluginManager.init(
          guard(() => {
            plugins.select(pluginManager.recommendedPluginNames());
            start();
          }),
        );
      }),
    );
  });
}
