(function () {
  const SHARE_TITLE = 'Campagne de dons — Revivre-France';
  const SHARE_MESSAGE = 'Revivre-France, association d’aide aux personnes touchées par les troubles anxieux, lance sa collecte de fin d’année. Objectif : 5000 € avant le 31/12. Un don de 100 € ne coûte que 34 € après impôt.';

  const pageUrl = window.location.href.split('#')[0];
  const toast = document.getElementById('share-toast');
  let toastTimer = null;

  const showToast = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
    }, 5000);
  };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        // On tente la méthode de secours ci-dessous.
      }
    }

    // Secours pour les navigateurs anciens ou les pages ouvertes en file://
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '-1000px';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(field);
    return copied;
  };

  const copyLink = () => copyText(pageUrl);

  const shareCampaign = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_MESSAGE, url: pageUrl });
        return;
      } catch (error) {
        // Partage annulé par l'utilisateur : on ne fait rien.
        if (error && error.name === 'AbortError') return;
        // Sinon, on retombe sur la copie du lien.
      }
    }

    const copied = await copyLink();
    showToast(copied
      ? 'Lien de la campagne copié : collez-le dans un e-mail, un message ou sur les réseaux sociaux.'
      : 'Le partage automatique n’est pas disponible : copiez le lien depuis la barre d’adresse de votre navigateur.');
  };

  document.querySelectorAll('[data-share-native]').forEach((button) => {
    button.addEventListener('click', shareCampaign);
  });

  document.querySelectorAll('[data-share-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const copied = await copyLink();
      showToast(copied
        ? 'Lien de la campagne copié !'
        : 'La copie a échoué : copiez le lien depuis la barre d’adresse de votre navigateur.');
    });
  });

  document.querySelectorAll('[data-share-message]').forEach((button) => {
    button.addEventListener('click', async () => {
      const copied = await copyText(`${SHARE_MESSAGE}\n\n${pageUrl}`);
      showToast(copied
        ? 'Message copié : collez-le dans un SMS, un e-mail ou un message sur les réseaux sociaux.'
        : 'La copie a échoué : sélectionnez le message affiché sur la page pour le copier.');
    });
  });

  // ------------------------------------------------------------------------
  //  Cagnotte : jauge de progression alimentée par cagnotte.json
  //  (montant mis à jour depuis l'administration : banniere/admin.php)
  // ------------------------------------------------------------------------
  const formatEuros = (value) => new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: false,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(value);

  const formatPourcentage = (value) => new Intl.NumberFormat('fr-FR', {
    useGrouping: false,
    maximumFractionDigits: value < 10 ? 1 : 0
  }).format(value);

  const renderProgress = (data) => {
    const section = document.getElementById('progression');
    const montant = Number(data && data.montant);
    const objectif = Number(data && data.objectif);

    if (!section) return;
    if (data && data.afficher === false) return;
    if (!Number.isFinite(montant) || montant <= 0) return;
    if (!Number.isFinite(objectif) || objectif <= 0) return;

    const pourcentage = (montant / objectif) * 100;
    const reste = objectif - montant;

    const montantEl = document.getElementById('cagnotte-montant');
    const objectifEl = document.getElementById('cagnotte-objectif');
    const barre = document.getElementById('cagnotte-barre');
    const remplissage = document.getElementById('cagnotte-remplissage');
    const pourcentageEl = document.getElementById('cagnotte-pourcentage');
    const resteEl = document.getElementById('cagnotte-reste');
    const dateEl = document.getElementById('cagnotte-date');

    if (montantEl) montantEl.textContent = formatEuros(montant);
    if (objectifEl) objectifEl.textContent = `sur ${formatEuros(objectif)}`;

    if (pourcentageEl) {
      pourcentageEl.textContent = `${formatPourcentage(pourcentage)} % de l’objectif atteint`;
    }

    if (resteEl) {
      resteEl.textContent = reste > 0
        ? `il reste ${formatEuros(reste)} à collecter.`
        : `objectif dépassé de ${formatEuros(Math.abs(reste))} 🎉`;
    }

    if (barre) {
      barre.setAttribute('aria-valuemax', String(objectif));
      barre.setAttribute('aria-valuenow', String(Math.round(montant * 100) / 100));
      barre.setAttribute('aria-valuetext', `${formatEuros(montant)} sur ${formatEuros(objectif)} (${formatPourcentage(pourcentage)} %)`);
    }

    document.querySelectorAll('[data-palier]').forEach((item) => {
      const seuil = Number(item.getAttribute('data-palier'));
      if (!Number.isFinite(seuil)) return;
      item.classList.toggle('is-reached', montant >= seuil);
      // Le palier « objectif » suit l'objectif de cagnotte.json (repère jaune)
      item.classList.toggle('is-goal', Math.abs(seuil - objectif) < 0.5);
    });

    if (dateEl && typeof data.date === 'string' && data.date.trim() !== '') {
      dateEl.textContent = `Dernière mise à jour de la cagnotte : ${data.date.trim()}`;
      dateEl.hidden = false;
    }

    section.hidden = false;

    if (remplissage) {
      window.requestAnimationFrame(() => {
        remplissage.style.width = `${Math.min(pourcentage, 100)}%`;
      });
    }
  };

  fetch(`cagnotte.json?v=${Date.now()}`, { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(renderProgress)
    .catch(() => {
      // Fichier absent ou illisible : la jauge reste masquée.
    });
})();
