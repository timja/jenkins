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

import { escape, toElementId } from "@/util/html";

const POLL_INTERVAL = 250;

function progressPanel({ translations, installing }) {
  const title = escape(translations.installWizard_installing_title);
  return `
    <header class="app-setup-wizard__header">
      <h1>${title}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__installation">
      <div class="app-setup-wizard__progress">
        <h2 id="installing-title">${escape(translations.installWizard_installing_banner)}</h2>
        <span class="app-setup-wizard__progress-count"></span>
        <div class="app-progress-bar">
          <span class="progress-bar app-progress-bar--animate" role="progressbar" aria-labelledby="installing-title" aria-valuemin="0" aria-valuemax="100" style="width: 0%;"></span>
        </div>
      </div>
      <div class="app-setup-wizard__plugins">
        ${installing.map((plugin) => progressRow(plugin, translations)).join("")}
      </div>
    </div>`;
}

/** Shows a plugin with the dependency that is being installed for it, or how many were. */
function progressRow(
  { name, title, installStatus, dependencies, currentDependency },
  translations,
) {
  let detail = currentDependency;
  if (!detail && installStatus === "success" && dependencies > 0) {
    detail = `${translations.installWizard_installCustom_dependenciesPrefix}: ${dependencies}`;
  }
  return `
    <div class="selected-plugin ${installStatus}" id="installing-${toElementId(name)}">
      <div>
        ${escape(title)}
        ${detail ? `<div class="app-setup-wizard__plugin-detail">${escape(detail)}</div>` : ""}
      </div>
    </div>`;
}

function installedPlugins(installing) {
  return `
    <div class="app-setup-wizard__plugins">
      ${installing
        .map(
          ({ name, title, installStatus }) =>
            `<div class="selected-plugin ${installStatus}" data-name="${toElementId(name)}">${escape(title)}</div>`,
        )
        .join("")}
    </div>`;
}

function failuresPanel({ translations, installing }) {
  return `
    <header class="app-setup-wizard__header">
      <h1>${escape(translations.installWizard_welcomePanel_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message">
      <h2>${escape(translations.installWizard_pluginInstallFailure_title)}</h2>
      <p>${escape(translations.installWizard_pluginInstallFailure_message)}</p>
      ${installedPlugins(installing)}
    </div>
    <footer class="app-setup-wizard__footer">
      <button type="button" class="jenkins-button jenkins-button--tertiary continue-with-failed-plugins">
        ${escape(translations.installWizard_continue)}
      </button>
      <button type="button" class="jenkins-button jenkins-button--primary retry-failed-plugins">
        ${escape(translations.installWizard_retry)}
      </button>
    </footer>`;
}

function incompletePanel({ translations, installing }) {
  return `
    <header class="app-setup-wizard__header">
      <h1>${escape(translations.installWizard_installIncomplete_title)}</h1>
    </header>
    <div class="app-setup-wizard__body app-setup-wizard__message">
      <h2>${escape(translations.installWizard_installIncomplete_banner)}</h2>
      <p>${escape(translations.installWizard_installIncomplete_message)}</p>
      ${installedPlugins(installing)}
    </div>
    <footer class="app-setup-wizard__footer">
      <button type="button" class="jenkins-button jenkins-button--tertiary install-home">
        ${escape(translations.installWizard_goBack)}
      </button>
      <button type="button" class="jenkins-button jenkins-button--primary resume-installation">
        ${escape(translations.installWizard_installIncomplete_resumeInstallationButtonLabel)}
      </button>
    </footer>`;
}

/** Turns a status from the update center, such as SuccessButRequiresRestart, into the class that shows it. */
function toState(installStatus) {
  if (installStatus.includes("Success")) {
    return "success";
  }
  if (installStatus.includes("Install")) {
    return "installing";
  }
  if (installStatus.includes("Fail")) {
    return "fail";
  }
  return "pending";
}

function isComplete(installStatus) {
  return ["success", "fail"].includes(toState(installStatus));
}

/**
 * The step that installs the selected plugins.
 */
export default function createInstallation({
  wizard,
  plugins,
  pluginManager,
  panels,
  guard,
  showStatePanel,
}) {
  // the selected plugins, with their state as `installStatus`
  let installing = [];
  let failed = new Set();
  let resuming = false;
  // the ID of the row that was last scrolled to
  let followed;

  function initInstalling() {
    installing = plugins.selected
      .map((name) => plugins.get(name))
      .filter(Boolean)
      .map((plugin) => ({ ...plugin, installStatus: "pending" }));
  }

  function trackFailure({ name, installStatus }) {
    if (toState(installStatus) === "fail") {
      failed.add(name);
    } else {
      failed.delete(name);
    }
  }

  function install(names) {
    plugins.select(names);
    // a function of its own, so that the progress panel is shown afresh once the installation has started
    panels.setPanel((data) => progressPanel({ ...data, installing: [] }));
    pluginManager.installPlugins(
      names,
      guard(() => showStatePanel()),
    );
  }

  function showProgress() {
    if (failed.size > 0) {
      panels.setPanel(failuresPanel, { installing });
      return;
    }
    if (!resuming) {
      initInstalling();
    }
    panels.setPanel(progressPanel, { installing });
    setTimeout(updateProgress, POLL_INTERVAL);
  }

  function updateProgress() {
    pluginManager.installStatus(
      guard(({ jobs, state }) => {
        const complete = jobs.filter(({ installStatus }) =>
          isComplete(installStatus),
        ).length;
        // there may be no jobs yet for the plugins that are pending
        const total = jobs.length || installing.length;

        jobs.forEach(trackFailure);
        updateInstalling(jobs);

        if (complete < total && state === "INITIAL_PLUGINS_INSTALLING") {
          panels.setPanel(progressPanel, { installing });
          showCompleted(complete, total);
          follow();
          setTimeout(updateProgress, POLL_INTERVAL);
        } else {
          showCompleted(total, total);
          showStatePanel(state);
        }
      }),
    );
  }

  /**
   * Updates the state of the selected plugins.
   *
   * Jobs run one at a time and in order, and the dependencies that a plugin still needs come right before it.
   */
  function updateInstalling(jobs) {
    const current = jobs.find(
      ({ installStatus }) => !isComplete(installStatus),
    );
    let dependencies = [];
    jobs.forEach((job) => {
      const plugin = installing.find(({ name }) => name === job.name);
      if (!plugin) {
        dependencies.push(job);
        return;
      }
      const isCurrent = job === current || dependencies.includes(current);
      plugin.installStatus = isCurrent
        ? "installing"
        : toState(job.installStatus);
      plugin.dependencies = dependencies.length;
      plugin.currentDependency = dependencies.includes(current)
        ? current.title
        : undefined;
      dependencies = [];
    });
  }

  function showCompleted(complete, total) {
    const bar = wizard.querySelector(".progress-bar");
    if (!bar) {
      return;
    }
    const percentage = (100 * complete) / total;
    bar.style.width = percentage + "%";
    bar.setAttribute("aria-valuenow", Math.round(percentage));
    wizard.querySelector(".app-setup-wizard__progress-count").textContent =
      `${complete} / ${total}`;
  }

  /** Scrolls to the plugin that is being installed, once for each plugin so that the user can still scroll. */
  function follow() {
    const row = wizard.querySelector(".selected-plugin.installing");
    if (row && row.id !== followed) {
      followed = row.id;
      row.scrollIntoView?.({ block: "nearest" });
    }
  }

  function retryFailed() {
    const names = [...failed];
    failed = new Set();
    install(names);
  }

  function continueWithFailed() {
    pluginManager.installPluginsDone(() => {
      pluginManager.installStatus(
        guard(({ state }) => {
          failed = new Set();
          showStatePanel(state);
        }),
      );
    });
  }

  function resume() {
    // keeps the state of the plugins that were installed before the restart
    resuming = true;
    install(
      installing
        .filter(({ installStatus }) => installStatus === "pending")
        .map(({ name }) => name),
    );
  }

  return {
    install,
    showProgress,

    /** Continues to show an installation that was started before the page was loaded. */
    attach(jobs) {
      // jobs without a correlation ID weren't selected, so they are probably dependencies
      plugins.select(
        jobs.filter((job) => job.correlationId).map(({ name }) => name),
      );
      jobs.forEach(trackFailure);
    },

    /** Offers to continue an installation that a restart interrupted. */
    showIncomplete(statuses) {
      plugins.select(Object.keys(statuses));
      initInstalling();
      installing.forEach((plugin) => {
        const state = toState(statuses[plugin.name]);
        plugin.installStatus = state === "installing" ? "pending" : state;
      });
      panels.setPanel(incompletePanel, { installing });
    },

    actions: {
      ".retry-failed-plugins": retryFailed,
      ".continue-with-failed-plugins": continueWithFailed,
      ".resume-installation": resume,
    },
  };
}
