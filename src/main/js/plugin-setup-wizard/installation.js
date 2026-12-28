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
import { styleMap } from "lit-html/directives/style-map.js";
import { toElementId } from "@/util/html";
import { button, layout } from "./layout";

const POLL_INTERVAL = 250;

function progressPanel({ translations, installing, complete = 0, total }) {
  const percentage = total ? (100 * complete) / total : 0;
  return layout({
    title: translations.installWizard_installing_title,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__installation">
        <div class="app-setup-wizard__progress">
          <h2 id="installing-title">
            ${translations.installWizard_installing_banner}
          </h2>
          <span class="app-setup-wizard__progress-count">
            ${total ? `${complete} / ${total}` : nothing}
          </span>
          <div class="app-progress-bar">
            <span
              class="progress-bar app-progress-bar--animate"
              role="progressbar"
              aria-labelledby="installing-title"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${Math.round(percentage)}
              style=${styleMap({ width: `${percentage}%` })}
            ></span>
          </div>
        </div>
        <div class="app-setup-wizard__plugins">
          ${installing.map(progressRow)}
        </div>
      </div>
    `,
  });
}

/** Shows a plugin with the dependency that is being installed for it. */
function progressRow({ name, title, installStatus, currentDependency }) {
  return html`
    <div
      class="selected-plugin ${installStatus}"
      id="installing-${toElementId(name)}"
    >
      <div>
        ${title}
        ${
          currentDependency
            ? html`
                <div class="app-setup-wizard__plugin-detail">
                  ${currentDependency}
                </div>
              `
            : nothing
        }
      </div>
    </div>
  `;
}

function failureRow({ name, title, errorMessage, neededBy }, translations) {
  return html`
    <div class="selected-plugin fail" data-name=${toElementId(name)}>
      <div>
        <strong>${title}</strong>
        ${
          errorMessage
            ? html`
                <div class="app-setup-wizard__failure-reason">
                  ${errorMessage}
                </div>
              `
            : nothing
        }
        ${
          neededBy.length > 0
            ? html`
                <div>
                  ${translations.installWizard_pluginInstallFailure_neededBy}
                  ${neededBy.join(", ")}
                </div>
              `
            : nothing
        }
      </div>
    </div>
  `;
}

function failuresPanel({ translations, causes }) {
  return layout({
    title: translations.installWizard_welcomePanel_title,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__message">
        <h2>${translations.installWizard_pluginInstallFailure_title}</h2>
        <p>${translations.installWizard_pluginInstallFailure_message}</p>
        <div class="app-setup-wizard__failures">
          ${causes.map((cause) => failureRow(cause, translations))}
        </div>
      </div>
    `,
    buttons: [
      button(
        "jenkins-button--tertiary continue-with-failed-plugins",
        translations.installWizard_continue,
      ),
      button(
        "jenkins-button--primary retry-failed-plugins",
        translations.installWizard_retry,
      ),
    ],
  });
}

function incompletePanel({ translations, installing }) {
  return layout({
    title: translations.installWizard_installIncomplete_title,
    body: html`
      <div class="app-setup-wizard__body app-setup-wizard__message">
        <h2>${translations.installWizard_installIncomplete_banner}</h2>
        <p>${translations.installWizard_installIncomplete_message}</p>
        <div class="app-setup-wizard__plugins">
          ${installing.map(
            ({ name, title, installStatus }) => html`
              <div
                class="selected-plugin ${installStatus}"
                data-name=${toElementId(name)}
              >
                ${title}
              </div>
            `,
          )}
        </div>
      </div>
    `,
    buttons: [
      button(
        "jenkins-button--tertiary install-home",
        translations.installWizard_goBack,
      ),
      button(
        "jenkins-button--primary resume-installation",
        translations.installWizard_installIncomplete_resumeInstallationButtonLabel,
      ),
    ],
  });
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

/** Gets the last job for each plugin, as the jobs from before a retry are still listed. */
function latestJobs(jobs) {
  const latest = new Map();
  jobs.forEach((job) => {
    latest.delete(job.name);
    latest.set(job.name, job);
  });
  return Array.from(latest.values());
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
  // the jobs that failed, by the name of the plugin
  let failed = new Map();
  let resuming = false;
  // the ID of the row that was last scrolled to
  let followed;

  function initInstalling() {
    installing = plugins.selected
      .map((name) => plugins.get(name))
      .filter(Boolean)
      .map((plugin) => ({ ...plugin, installStatus: "pending" }));
  }

  function trackFailure(job) {
    if (toState(job.installStatus) === "fail") {
      failed.set(job.name, job);
    } else {
      failed.delete(job.name);
    }
  }

  /** Gets the plugins that failed by themselves, with the selected plugins that failed because of them. */
  function failureCauses() {
    const failedDependencies = (name) =>
      plugins.dependenciesOf(name).filter((other) => failed.has(other));
    return Array.from(failed.values())
      .filter(({ name }) => failedDependencies(name).length === 0)
      .map((job) => ({
        ...job,
        neededBy: installing
          .filter(({ name }) => failedDependencies(name).includes(job.name))
          .filter(({ name }) => failed.has(name))
          .map(({ title }) => title),
      }));
  }

  function install(names) {
    plugins.select(names);
    startInstalling(names);
  }

  function startInstalling(names) {
    // a function of its own, so that the progress panel is shown afresh once the installation has started
    panels.setPanel((data) => progressPanel({ ...data, installing: [] }));
    pluginManager.installPlugins(
      names,
      guard(() => showStatePanel()),
    );
  }

  function showProgress() {
    if (!resuming) {
      initInstalling();
    }
    if (failed.size > 0) {
      panels.setPanel(failuresPanel, { causes: failureCauses() });
      return;
    }
    panels.setPanel(progressPanel, { installing });
    setTimeout(updateProgress, POLL_INTERVAL);
  }

  function updateProgress() {
    pluginManager.installStatus(
      guard(({ jobs: allJobs, state }) => {
        const jobs = latestJobs(allJobs);
        const complete = jobs.filter(({ installStatus }) =>
          isComplete(installStatus),
        ).length;
        // there may be no jobs yet for the plugins that are pending
        const total = jobs.length || installing.length;

        jobs.forEach(trackFailure);
        updateInstalling(jobs);

        // Jenkins stays in this state for a while after the last plugin, and until the user decides about failures
        if (
          state === "INITIAL_PLUGINS_INSTALLING" &&
          (complete < total || failed.size === 0)
        ) {
          panels.setPanel(progressPanel, { installing, complete, total });
          follow();
          setTimeout(updateProgress, POLL_INTERVAL);
        } else {
          panels.setPanel(progressPanel, {
            installing,
            complete: total,
            total,
          });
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
      plugin.currentDependency = dependencies.includes(current)
        ? current.title
        : undefined;
      dependencies = [];
    });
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
    const names = Array.from(failed.keys());
    failed = new Map();
    // the plugins that succeeded stay selected, to show the progress of all of them
    startInstalling(names);
  }

  function continueWithFailed() {
    pluginManager.installPluginsDone(() => {
      pluginManager.installStatus(
        guard(({ state }) => {
          failed = new Map();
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
      // jobs without a correlation ID weren't selected, so they are probably dependencies; others are from a retry
      const correlationId = jobs.find(
        (job) => job.correlationId,
      )?.correlationId;
      plugins.select(
        jobs
          .filter((job) => correlationId && job.correlationId === correlationId)
          .map(({ name }) => name),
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
