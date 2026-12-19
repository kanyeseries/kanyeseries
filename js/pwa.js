(() => {
  const APP_NAME = 'Kanye Series';
  const SW_PATH = './service-worker.js';
  const INSTALL_DISMISSAL_KEY = 'kanye-install-dismissed-until';

  const isAppInstalled = () => {
    const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const navigatorStandalone = window.navigator.standalone === true;
    const isInstalled = standalone || navigatorStandalone;
    return isInstalled;
  };

  const getInstallDismissedUntil = () => {
    try {
      return Number(localStorage.getItem(INSTALL_DISMISSAL_KEY) || 0);
    } catch (error) {
      console.warn('[PWA] Could not read install prompt preference:', error);
      return 0;
    }
  };

  const dismissInstallPromptForAWeek = () => {
    try {
      localStorage.setItem(INSTALL_DISMISSAL_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    } catch (error) {
      console.warn('[PWA] Could not save install prompt preference:', error);
    }
  };

  const createInstallPrompt = () => {
    if (document.getElementById('kanye-install-button')) {
      return document.getElementById('kanye-install-button');
    }

    const button = document.createElement('div');
    button.id = 'kanye-install-button';
    button.setAttribute('role', 'region');
    button.setAttribute('aria-label', `Install ${APP_NAME}`);
    button.className = 'fixed bottom-5 left-1/2 z-50 hidden w-[min(92vw,26rem)] -translate-x-1/2 flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 text-left shadow-[0_2rem_3rem_rgba(15,23,42,0.18)] transition-all duration-300 md:left-auto md:right-5 md:translate-x-0';
    button.hidden = true;
    button.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-900 text-lg text-white">
            <i class="bi bi-download"></i>
          </div>
          <div>
            <div class="text-base font-black text-slate-900">Install app</div>
            <div class="text-xs font-medium text-slate-500">Add Kanye Series to your home screen</div>
          </div>
        </div>
        <button type="button" data-install-dismiss aria-label="Dismiss install prompt" class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><i class="bi bi-x-lg"></i></button>
      </div>
      <div class="flex items-center justify-end gap-2">
        <button type="button" data-install-dismiss class="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Later</button>
        <button type="button" data-install-action class="rounded-xl bg-blue-900 px-3 py-2 text-xs font-bold text-white">Install</button>
      </div>
    `;
    document.body.appendChild(button);
    return button;
  };

  const createNetworkStatus = () => {
    if (document.getElementById('kanye-network-status')) {
      return document.getElementById('kanye-network-status');
    }

    const status = document.createElement('div');
    status.id = 'kanye-network-status';
    status.className = 'fixed bottom-20 left-1/2 z-[60] hidden w-[min(92vw,30rem)] -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur md:bottom-5';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    document.body.appendChild(status);
    return status;
  };

  const registerServiceWorker = async () => {
    if (!('serviceWorker' in navigator)) {
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register(SW_PATH, {
        scope: './',
        updateViaCache: 'none'
      });

      if (registration.waiting) {
        handleServiceWorkerUpdate(registration);
      }

      registration.addEventListener('updatefound', () => {
        const installingWorker = registration.installing;
        if (!installingWorker) return;

        installingWorker.addEventListener('statechange', () => {
          if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
            handleServiceWorkerUpdate(registration);
          }
        });
      });

      let shouldReloadForUpdate = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (shouldReloadForUpdate) window.location.reload();
      });
      registration.__reloadAfterUpdate = () => { shouldReloadForUpdate = true; };
    } catch (error) {
      console.warn('[PWA] Service worker registration failed:', error);
    }
  };

  const handleServiceWorkerUpdate = (registration) => {
    const awaiting = registration.waiting;
    if (!awaiting) return;

    if (typeof Swal !== 'undefined') {
      Swal.fire({
        title: 'Update available',
        text: 'A new version of Kanye Series is ready. Update now?',
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: 'Update',
        cancelButtonText: 'Later',
        confirmButtonColor: '#1e3a8a',
        reverseButtons: true,
        allowOutsideClick: false
      }).then((result) => {
        if (!result.isConfirmed) return;

        registration.__reloadAfterUpdate?.();
        awaiting.postMessage({ type: 'SKIP_WAITING' });
        awaiting.addEventListener('statechange', () => {
          if (awaiting.state === 'activated') {
            window.location.reload();
          }
        });
      });
    }
  };

  const setupInstallPrompt = () => {
    const installButton = createInstallPrompt();
    if (!installButton) return;
    const installAction = installButton.querySelector('[data-install-action]');
    const dismissActions = installButton.querySelectorAll('[data-install-dismiss]');

    let deferredPrompt = null;

    const hideInstallButton = () => {
      installButton.classList.add('hidden');
      installButton.hidden = true;
      installButton.setAttribute('aria-hidden', 'true');
    };

    const showInstallButton = () => {
      const dismissedUntil = getInstallDismissedUntil();
      if (isAppInstalled() || dismissedUntil > Date.now()) {
        hideInstallButton();
        return;
      }

      installButton.classList.remove('hidden');
      installButton.hidden = false;
      installButton.setAttribute('aria-hidden', 'false');
    };

    const syncInstallButtonState = () => {
      if (isAppInstalled()) {
        hideInstallButton();
        return;
      }

      if (deferredPrompt) {
        showInstallButton();
      } else {
        hideInstallButton();
      }
    };

    if (isAppInstalled()) {
      hideInstallButton();
    }

    const standaloneMedia = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
    if (standaloneMedia && typeof standaloneMedia.addEventListener === 'function') {
      standaloneMedia.addEventListener('change', syncInstallButtonState);
    } else if (standaloneMedia && typeof standaloneMedia.addListener === 'function') {
      standaloneMedia.addListener(syncInstallButtonState);
    }

    const mobileViewport = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
    if (mobileViewport && typeof mobileViewport.addEventListener === 'function') {
      mobileViewport.addEventListener('change', syncInstallButtonState);
    } else if (mobileViewport && typeof mobileViewport.addListener === 'function') {
      mobileViewport.addListener(syncInstallButtonState);
    }

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      if (isAppInstalled()) {
        deferredPrompt = null;
        hideInstallButton();
        return;
      }

      deferredPrompt = event;
      syncInstallButtonState();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      hideInstallButton();
      console.info('[PWA] App installed successfully.');
    });

    installAction?.addEventListener('click', async () => {
      if (!deferredPrompt) {
        hideInstallButton();
        return;
      }

      try {
        await deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === 'accepted') {
          console.info('[PWA] User accepted the install prompt.');
        }
      } catch (error) {
        console.warn('[PWA] Install prompt failed:', error);
      } finally {
        deferredPrompt = null;
        hideInstallButton();
      }
    });

    dismissActions.forEach(action => action.addEventListener('click', () => {
      dismissInstallPromptForAWeek();
      hideInstallButton();
    }));
  };

  const setupNetworkStatus = () => {
    const status = createNetworkStatus();
    if (!status) return;

    let hideTimeout;
    const showToast = (message, type = 'info', duration = 3500) => {
      status.textContent = message;
      status.classList.remove('hidden');
      window.clearTimeout(hideTimeout);
      status.classList.toggle('border-emerald-200', type === 'success');
      status.classList.toggle('bg-emerald-50/95', type === 'success');
      status.classList.toggle('text-emerald-900', type === 'success');
      status.classList.toggle('border-amber-200', type !== 'success');
      status.classList.toggle('bg-amber-50/95', type !== 'success');
      status.classList.toggle('text-amber-950', type !== 'success');
      if (duration > 0) {
        hideTimeout = window.setTimeout(() => status.classList.add('hidden'), duration);
      }
    };

    window.KanyePwa = { showToast };

    if (!navigator.onLine) {
      showToast('You’re offline. Saved products and profile details remain available.', 'info', 0);
    }
    window.addEventListener('online', () => {
      showToast('You’re back online.', 'success');
    });
    window.addEventListener('offline', () => {
      showToast('You’re offline. Saved products and profile details remain available.', 'info', 0);
    });
  };

  const init = () => {
    if (typeof Swal === 'undefined') {
      console.info('[PWA] SweetAlert2 not available, update prompt will be silent.');
    }

    setupNetworkStatus();
    setupInstallPrompt();
    registerServiceWorker();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
