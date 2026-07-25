import { fmt } from '../constants';

export interface RecapItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  category: string;
  price: number;
  quantity: number;
}

export interface Customer {
  firstname: string;
  lastname: string;
  phone: string;
}

const AVATAR_COLORS = [
  "#B6481E", "#3F7D58", "#C68A1F", "#33476C",
  "#B23A33", "#C95B2C", "#283A58", "#6B4226",
  "#2E7D6B", "#8E5B9A", "#1F7A8C", "#A6763D",
];

export interface RenderInterfaceRecap {
  items: RecapItem[];
  customers: Customer[];
  // Fusion : items + customer (doc 4) + amountReceived (doc 3, absent de doc 4).
  onConfirm: (items: RecapItem[], customer: Customer | null, amountReceived: number) => void;
  onCancel: (items: RecapItem[]) => void;
  // Reçoit le client sélectionné ou nouvellement créé, pour que l'appelant
  // reste synchronisé avec l'état interne de RecapSheet (même contrat que ClientBar).
  onSaveCustomer?: (customer: Customer) => void;
  selectedCustomer?: (customer: Customer) => void;
  defaultCustomer?: Customer | null;
}

export class RecapSheet {
  private el: HTMLElement;
  private clientOverlayEl: HTMLDivElement;
  private newClientOverlayEl: HTMLDivElement;

  private items: RecapItem[] = [];
  private total: number = 0;

  private customers: Customer[] = [];
  private clientSearchTerm = "";
  private selectedCustomer: Customer | null = null;

  // Passe à true dès qu'on a déjà affiché le rappel client une fois : un
  // second clic sur "Confirmer" laisse alors la vente partir sans client
  // (uniquement si le montant reçu est déjà suffisant, voir updateChange).
  private reminderShown = false;

  private onConfirm?: (items: RecapItem[], customer: Customer | null, amountReceived: number) => void;
  private onCancel?: (items: RecapItem[]) => void;
  private onSaveCustomer?: (customer: Customer) => void;
  private setSelectedCustomer?: (customer: Customer) => void;

  // Callbacks internes au paiement, réattachées à chaque render() ; on les
  // garde en propriété pour pouvoir les rappeler depuis removeFromCartItems
  // (fix du bug de doc 3 : la monnaie n'était jamais recalculée après
  // suppression d'un article).
  private updateChangeFn: () => void = () => {};

  constructor(mountPoint: HTMLElement) {
    this.el = mountPoint;

    // Comme dans ClientBar : les overlays secondaires (recherche client,
    // nouveau client) ne dépendent pas de conteneurs statiques dans
    // index.html. On les crée une fois, attachés au body, et on les
    // vide/remplit à la demande.
    this.clientOverlayEl = document.createElement("div");
    this.clientOverlayEl.id = "recap-client-overlay";
    document.body.appendChild(this.clientOverlayEl);

    this.newClientOverlayEl = document.createElement("div");
    this.newClientOverlayEl.id = "recap-new-client-overlay";
    document.body.appendChild(this.newClientOverlayEl);
  }

  getItems() { return this.items; }
  setItems(_items: RecapItem[]) { this.items = _items; }
  getTotal() { return this.total; }
  setTotal(_total: number) { this.total = _total; }

  onClose() {
    this.setItems([]);
    this.selectedCustomer = null;
    this.reminderShown = false;
    this.el.innerHTML = ``;
    this.resetClientSheet();
    this.resetClientOverlay();
  }

  removeFromCartItems(idx: number): void {
    const items = this.getItems();
    items.splice(idx, 1);
    this.setItems(items);
    this.renderItems();
    this.renderRecapTotal();
    // Fix doc 3 : le total a changé, il faut recalculer la monnaie à
    // rendre / la disponibilité du bouton "Confirmer" en conséquence.
    this.updateChangeFn();
    if (items.length == 0) {
      this.onClose();
    }
  }

  private getCustomerInitials(firstname: string, lastname: string): string {
    return ((firstname[0] ?? "") + (lastname[0] ?? "")).toUpperCase();
  }

  private avatarColorFor(phone: string): string {
    let hash = 0;
    for (let i = 0; i < phone.length; i++) hash += phone.charCodeAt(i);
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
  }

  // ---------------------------------------------------------------------
  // Sheet principale (récapitulatif)
  // ---------------------------------------------------------------------

  render(interfaceRender: RenderInterfaceRecap): void {
    this.setItems(interfaceRender.items);
    this.customers = interfaceRender.customers;
    this.onConfirm = interfaceRender.onConfirm;
    this.onCancel = interfaceRender.onCancel;
    this.onSaveCustomer = interfaceRender.onSaveCustomer;
    this.setSelectedCustomer = interfaceRender.selectedCustomer;
    this.selectedCustomer = interfaceRender.defaultCustomer ?? null;
    this.reminderShown = false;

    this.el.innerHTML = `
      <div class="overlay show" id="recap-overlay">
        <div class="sheet modal-recap" style="max-height:88vh;">
          <div class="sheet-handle"></div>
          <h3>Récapitulatif</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Vérifiez avant de confirmer</div>
          <div class="recap-items" id="recap-items"></div>
          <div class="recap-totals">
            <div class="sum-row"><span>Sous-total</span><span id="recap-subtotal">${fmt(this.getTotal())}</span></div>
            <div class="sum-row"><span>Remise</span><span style="color:var(--green);">— 0 F</span></div>
          </div>
          <div class="recap-total-box">
            <span class="lab">TOTAL</span>
            <span class="amt" id="recap-total">${fmt(this.getTotal())}</span>
          </div>
          <div class="price-field">
            <div style="flex:1;">
              <label>MONTANT REÇU</label>
              <input type="number" id="amount-received" min="0" step="1" placeholder="0">
            </div>
            <span class="unit">FCFA</span>
          </div>
          <div class="change-row" id="change-row">
            <span class="lab">Monnaie à rendre</span>
            <span class="amt" id="change-amount">${fmt(0)}</span>
          </div>
          <div class="payment-hint">Espèces · Mobile Money · Carte</div>
          <div id="recap-client-block" style="background:var(--paper-deep); border-radius:12px; padding:14px; margin-bottom:14px; text-align:center;"></div>
          <div class="sheet-actions">
            <button class="btn-cancel" id="recap-btn-cancel">Modifier</button>
            <button class="btn-confirm" id="recap-btn-confirm" disabled>Confirmer la vente</button>
          </div>
        </div>
      </div>
    `;

    const amountInput = this.el.querySelector<HTMLInputElement>("#amount-received")!;
    const changeAmountEl = this.el.querySelector<HTMLElement>("#change-amount")!;
    const changeRowEl = this.el.querySelector<HTMLElement>("#change-row")!;
    const confirmBtn = this.el.querySelector<HTMLButtonElement>("#recap-btn-confirm")!;

    const readAmountReceived = (): number => {
      const val = parseFloat(amountInput.value);
      return Number.isFinite(val) ? val : 0;
    };

    const updateChange = (): void => {
      const received = readAmountReceived();
      const change = received - this.getTotal();

      changeAmountEl.textContent = fmt(Math.max(0, change));

      const insufficient = received < this.getTotal();
      changeRowEl.classList.toggle("insufficient", insufficient);
      // Blocage dur : impossible de confirmer une vente sans le montant
      // suffisant, peu importe l'état du rappel client.
      confirmBtn.disabled = insufficient || received === 0;
    };
    this.updateChangeFn = updateChange;

    amountInput.addEventListener("input", updateChange);
    updateChange();

    this.el.querySelector("#recap-btn-cancel")?.addEventListener("click", () => {
      this.onCancel?.(this.getItems());
      this.onClose();
    });

    confirmBtn.addEventListener("click", () => {
      // Rappel souple : pas de client sélectionné et pas encore rappelé
      // une fois -> on avertit et on laisse une chance de choisir, sans
      // bloquer la vente au clic suivant.
      if (!this.selectedCustomer && !this.reminderShown) {
        this.remindSelectCustomer();
        this.reminderShown = true;
        return;
      }
      this.onConfirm?.(this.getItems(), this.selectedCustomer, readAmountReceived());
    });

    this.renderItems();
    this.renderRecapTotal();
    this.renderClientBlock();
  }

  private renderItems(): void {
    const container = this.el.querySelector("#recap-items");
    if (!container) return;

    container.innerHTML = this.getItems()
      .map(
        (item, idx) => `
      <div class="recap-row">
        <span class="ic">${item.icon}</span>
        <div class="info">
          <div class="pname">${item.name}</div>
          <div class="qty" style="color:var(--rust)">× ${item.quantity}</div>
        </div>
        <span class="amt">${fmt(item.price)}</span>
        <button class="del" data-idx="${idx}">✕</button>
      </div>
    `
      )
      .join("");

    container.querySelectorAll<HTMLElement>(".del").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.idx ?? "0");
        this.removeFromCartItems(idx);
      });
    });
  }

  private renderRecapTotal(): void {
    const total = this.getItems().reduce(
      (acc, item) => acc + item.price * item.quantity,
      0
    );
    this.setTotal(total);
    const sub = this.el.querySelector("#recap-subtotal");
    const tot = this.el.querySelector("#recap-total");
    if (sub) sub.innerHTML = fmt(total);
    if (tot) tot.innerHTML = fmt(total);
  }

  // Reflète this.selectedCustomer dans le bloc client du récap.
  private renderClientBlock(): void {
    const block = this.el.querySelector<HTMLElement>("#recap-client-block");
    if (!block) return;

    if (this.selectedCustomer) {
      const c = this.selectedCustomer;
      this.setSelectedCustomer?.(c);
      // Un client vient d'être choisi : on peut relâcher le rappel pour
      // la suite (si jamais il est déselectionné plus tard).
      this.reminderShown = false;
      block.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px; text-align:left;">
          <div class="avatar" style="background:${this.avatarColorFor(c.phone)}; width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; font-size:11px; flex-shrink:0;">
            ${this.getCustomerInitials(c.firstname, c.lastname)}
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700; color:var(--ink);">${c.firstname} ${c.lastname}</div>
            <div style="font-size:9.5px; color:var(--ink-muted); margin-top:1px;">${c.phone}</div>
          </div>
          <button class="btn-cancel" id="recap-btn-change-client" style="padding:6px 10px; flex-shrink:0;">Changer</button>
        </div>
      `;
      block.querySelector("#recap-btn-change-client")?.addEventListener("click", () => {
        this.renderClientSheet();
      });
    } else {
      block.innerHTML = `
        <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:8px;">Aucun client identifié</div>
        <button class="btn-cancel" style="width:100%;" id="recap-btn-choose-client">Choisir un client</button>
      `;
      block.querySelector("#recap-btn-choose-client")?.addEventListener("click", () => {
        this.renderClientSheet();
      });
    }
  }

  // Fait clignoter/trembler le bloc client pour rappeler qu'il faut en
  // sélectionner un, sans bloquer la vente : un second clic sur "Confirmer"
  // laissera passer la vente sans client (voir reminderShown), à condition
  // que le montant reçu soit déjà suffisant.
  private remindSelectCustomer(): void {
    const block = this.el.querySelector<HTMLElement>("#recap-client-block");
    if (!block) return;

    block.style.transition = "background 0.15s ease";
    block.style.background = "#F7D9D6"; // rose/rouge léger

    block.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(4px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 250, iterations: 1 }
    );

    setTimeout(() => {
      block.style.background = "var(--paper-deep)";
    }, 600);
  }

  // ---------------------------------------------------------------------
  // Sheet "Identifier le client"
  // ---------------------------------------------------------------------

  private renderClientSheet(): void {
    this.clientSearchTerm = "";

    this.clientOverlayEl.innerHTML = `
      <div class="overlay show">
        <div class="sheet" style="max-height:88vh;">
          <div class="sheet-handle"></div>
          <h3>Identifier le client</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Recherchez par nom ou numéro</div>

          <div class="search-input-wrap" id="client-search-wrap" style="margin-bottom:12px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.4" y2="16.4"/></svg>
            <input type="text" id="client-search-input" placeholder="Nom ou téléphone...">
            <button class="search-clear" id="client-search-clear">✕</button>
          </div>

          <div class="clients-grid" id="client-results-list" style="grid-template-columns:1fr; max-height:38vh; overflow-y:auto; margin-bottom:14px;"></div>

          <button class="btn-confirm" style="width:100%;" id="nouveau-client">+ Nouveau client</button>
        </div>
      </div>
    `;

    this.clientOverlayEl
      .querySelector<HTMLButtonElement>("#nouveau-client")
      ?.addEventListener("click", () => this.renderClientOverlay());

    this.clientOverlayEl
      .querySelector<HTMLButtonElement>("#client-search-clear")
      ?.addEventListener("click", () => this.clearClientSearch());

    const searchInput = this.clientOverlayEl.querySelector<HTMLInputElement>("#client-search-input");
    const searchWrap = this.clientOverlayEl.querySelector<HTMLElement>("#client-search-wrap");
    searchInput?.addEventListener("focus", () => searchWrap?.classList.add("focus"));
    searchInput?.addEventListener("blur", () => searchWrap?.classList.remove("focus"));
    searchInput?.addEventListener("input", () => {
      this.clientSearchTerm = searchInput.value.toLowerCase();
      this.renderClientResults();
    });

    // Ferme le sheet si on clique sur le fond assombri (en dehors de la carte).
    this.clientOverlayEl.querySelector(".overlay")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) this.resetClientSheet();
    });

    this.renderClientResults();
  }

  private renderClientResults(): void {
    const term = this.clientSearchTerm;
    const filtered = !term
      ? this.customers
      : this.customers.filter(
          (c) =>
            `${c.firstname} ${c.lastname}`.toLowerCase().includes(term) ||
            c.phone.replace(/\s/g, "").includes(term.replace(/\s/g, ""))
        );

    const list = this.clientOverlayEl.querySelector<HTMLElement>("#client-results-list");
    if (!list) return;

    if (filtered.length === 0) {
      list.innerHTML = `<div class="no-results"><span class="mark">Aucun client</span>Créez une nouvelle fiche ci-dessous</div>`;
      return;
    }

    list.innerHTML = filtered
      .map(
        (c) => `
      <div class="client-card" style="cursor:pointer;" data-phone="${c.phone}">
        <div class="avatar" style="background:${this.avatarColorFor(c.phone)};">${this.getCustomerInitials(c.firstname, c.lastname)}</div>
        <div class="info">
          <div class="cname">${c.firstname} ${c.lastname}</div>
          <div class="cphone">${c.phone}</div>
        </div>
      </div>
    `
      )
      .join("");

    list.querySelectorAll<HTMLElement>(".client-card").forEach((card) => {
      card.addEventListener("click", () => {
        const phone = card.dataset.phone;
        if (phone) this.selectCustomer(phone);
      });
    });
  }

  private selectCustomer(phone: string): void {
    const customer = this.customers.find((c) => c.phone === phone);
    if (!customer) return;
    this.selectedCustomer = customer;
    this.renderClientBlock();
    this.resetClientSheet();
  }

  private resetClientSheet(): void {
    this.clientOverlayEl.innerHTML = ``;
  }

  private clearClientSearch(): void {
    const input = this.clientOverlayEl.querySelector<HTMLInputElement>("#client-search-input");
    if (input) input.value = "";
    this.clientSearchTerm = "";
    this.renderClientResults();
  }

  // ---------------------------------------------------------------------
  // Sheet "Nouveau client" (validation + formatage téléphone +242 7X XXX XX XX)
  // ---------------------------------------------------------------------

  private renderClientOverlay(): void {
    this.newClientOverlayEl.innerHTML = `
      <div class="overlay show">
        <div class="sheet">
          <div class="sheet-handle"></div>
          <h3>Nouveau client</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Enregistré pour vos prochaines ventes</div>

          <div class="field"><label>Prénom</label><input type="text" id="new-client-firstname"></div>
          <div id="new-client-firstname-error" style="display:none; color:var(--rust); font-size:9.5px; font-weight:600; margin:-8px 0 10px;">
            Le prénom doit contenir au moins 3 caractères
          </div>
          <div class="field"><label>Nom</label><input type="text" id="new-client-lastname"></div>
          <div id="new-client-lastname-error" style="display:none; color:var(--rust); font-size:9.5px; font-weight:600; margin:-8px 0 10px;">
            Le nom doit contenir au moins 3 caractères
          </div>
          <div class="field" style="margin-bottom:0;">
            <label>Téléphone</label>
            <input type="tel" id="new-client-phone" placeholder="+242 7X XXX XX XX" value="+242 ">
          </div>
          <div id="new-client-phone-error" style="display:none; color:var(--rust); font-size:9.5px; font-weight:600; margin-top:5px;">
            Format invalide — attendu +242 7X XXX XX XX
          </div>

          <div class="sheet-actions" style="margin-top:14px;">
            <button class="btn-cancel" id="cancel-new-client">Annuler</button>
            <button class="btn-confirm" id="save-new-client">Enregistrer</button>
          </div>
        </div>
      </div>
    `;

    this.newClientOverlayEl
      .querySelector<HTMLButtonElement>("#cancel-new-client")
      ?.addEventListener("click", () => this.resetClientOverlay());

    const firstnameInput = this.newClientOverlayEl.querySelector<HTMLInputElement>("#new-client-firstname");
    const firstnameError = this.newClientOverlayEl.querySelector<HTMLElement>("#new-client-firstname-error");
    firstnameInput?.addEventListener("input", () => {
      if (firstnameError) firstnameError.style.display = "none";
    });

    const lastnameInput = this.newClientOverlayEl.querySelector<HTMLInputElement>("#new-client-lastname");
    const lastnameError = this.newClientOverlayEl.querySelector<HTMLElement>("#new-client-lastname-error");
    lastnameInput?.addEventListener("input", () => {
      if (lastnameError) lastnameError.style.display = "none";
    });

    const PHONE_PREFIX = "+242 ";
    const phoneInput = this.newClientOverlayEl.querySelector<HTMLInputElement>("#new-client-phone");
    const phoneError = this.newClientOverlayEl.querySelector<HTMLElement>("#new-client-phone-error");

    const clampPhoneSelection = () => {
      if (!phoneInput) return;
      const start = phoneInput.selectionStart ?? 0;
      const end = phoneInput.selectionEnd ?? 0;
      if (start < PHONE_PREFIX.length || end < PHONE_PREFIX.length) {
        const pos = phoneInput.value.length;
        phoneInput.setSelectionRange(pos, pos);
      }
    };
    phoneInput?.addEventListener("click", clampPhoneSelection);
    phoneInput?.addEventListener("keyup", clampPhoneSelection);

    phoneInput?.addEventListener("input", () => {
      let raw = phoneInput.value;
      if (!raw.startsWith("+242")) {
        raw = PHONE_PREFIX + raw.replace(/\D/g, "");
      }
      const digits = this.extractLocalPhoneDigits(raw);
      phoneInput.value = PHONE_PREFIX + this.formatLocalPhoneDigits(digits);
      phoneInput.setSelectionRange(phoneInput.value.length, phoneInput.value.length);
      if (phoneError) phoneError.style.display = "none";
    });
    phoneInput?.addEventListener("focus", () => {
      if (!phoneInput.value) phoneInput.value = PHONE_PREFIX;
      clampPhoneSelection();
    });

    this.newClientOverlayEl
      .querySelector<HTMLButtonElement>("#save-new-client")
      ?.addEventListener("click", () => {
        let hasError = false;

        const firstname = firstnameInput?.value ?? "";
        if (firstname.length < 3) {
          if (firstnameError) firstnameError.style.display = "block";
          hasError = true;
        } else if (firstnameError) {
          firstnameError.style.display = "none";
        }

        const lastname = lastnameInput?.value ?? "";
        if (lastname.length < 3) {
          if (lastnameError) lastnameError.style.display = "block";
          hasError = true;
        } else if (lastnameError) {
          lastnameError.style.display = "none";
        }

        const phone = phoneInput?.value ?? "";
        const localDigits = this.extractLocalPhoneDigits(phone);
        if (localDigits.length !== 9) {
          if (phoneError) phoneError.style.display = "block";
          hasError = true;
        } else if (phoneError) {
          phoneError.style.display = "none";
        }

        if (hasError) return;

        // Évite les doublons : réutilise la fiche existante si ce numéro existe déjà.
        const existing = this.customers.find((c) => c.phone === phone);
        const newClient: Customer = existing ?? { firstname, lastname, phone };
        if (!existing) this.customers.unshift(newClient);

        this.selectedCustomer = newClient;
        this.renderClientBlock();

        this.resetClientOverlay();
        this.resetClientSheet();

        this.onSaveCustomer?.(newClient);
      });
  }

  private extractLocalPhoneDigits(raw: string): string {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("242")) digits = digits.slice(3);
    return digits.slice(0, 9);
  }

  private formatLocalPhoneDigits(digits: string): string {
    const groups = [2, 3, 2, 2];
    let out = "";
    let i = 0;
    for (const size of groups) {
      if (i >= digits.length) break;
      out += (out ? " " : "") + digits.slice(i, i + size);
      i += size;
    }
    return out;
  }

  private resetClientOverlay(): void {
    this.newClientOverlayEl.innerHTML = ``;
  }
}
