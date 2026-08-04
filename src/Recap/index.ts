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

/**
 * Anonymat total (voir doc RenderInterfaceRecap) : un `Customer` n'est plus une fiche
 * nommée avec téléphone, mais un profil générique (ex: "Garçon", "Femme"...) identifié
 * par un id stable. `label` est le seul texte affiché.
 */
export interface Customer {
  id: string;
  label: string;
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
  selectedCustomer?: (customer: Customer) => void;
  defaultCustomer?: Customer | null;
}

export class RecapSheet {
  private el: HTMLElement;
  private clientOverlayEl: HTMLDivElement;

  private items: RecapItem[] = [];
  private total: number = 0;

  private customers: Customer[] = [];
  private selectedCustomer: Customer | null = null;

  // Passe à true dès qu'on a déjà affiché le rappel client une fois : un
  // second clic sur "Confirmer" laisse alors la vente partir sans client
  // (uniquement si le montant reçu est déjà suffisant, voir updateChange).
  private reminderShown = false;

  private onConfirm?: (items: RecapItem[], customer: Customer | null, amountReceived: number) => void;
  private onCancel?: (items: RecapItem[]) => void;
  private setSelectedCustomer?: (customer: Customer) => void;

  // Callbacks internes au paiement, réattachées à chaque render() ; on les
  // garde en propriété pour pouvoir les rappeler depuis removeFromCartItems
  // (fix du bug de doc 3 : la monnaie n'était jamais recalculée après
  // suppression d'un article).
  private updateChangeFn: () => void = () => {};

  constructor(mountPoint: HTMLElement) {
    this.el = mountPoint;

    // Comme dans ClientBar : l'overlay de sélection de profil ne dépend pas
    // d'un conteneur statique dans index.html. On le crée une fois, attaché
    // au body, et on le vide/remplit à la demande.
    this.clientOverlayEl = document.createElement("div");
    this.clientOverlayEl.id = "recap-client-overlay";
    document.body.appendChild(this.clientOverlayEl);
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

  private getCustomerInitials(label: string): string {
    return label.slice(0, 2).toUpperCase();
  }

  private avatarColorFor(id: string): string {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash += id.charCodeAt(i);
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
          <div class="avatar" style="background:${this.avatarColorFor(c.id)}; width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; font-size:11px; flex-shrink:0;">
            ${this.getCustomerInitials(c.label)}
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700; color:var(--ink);">${c.label}</div>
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
  // Sheet "Identifier le client" — anonymat total : une grille de profils
  // génériques (voir Customer), pas de recherche ni de création de fiche.
  // ---------------------------------------------------------------------

  private renderClientSheet(): void {
    this.clientOverlayEl.innerHTML = `
      <div class="overlay show">
        <div class="sheet" style="max-height:88vh;">
          <div class="sheet-handle"></div>
          <h3>Identifier le client</h3>
          <div class="catalog-price" style="margin-bottom:10px;">Sélectionnez un profil</div>

          <div class="clients-grid" id="client-results-list" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;"></div>
        </div>
      </div>
    `;

    // Ferme le sheet si on clique sur le fond assombri (en dehors de la carte).
    this.clientOverlayEl.querySelector(".overlay")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) this.resetClientSheet();
    });

    this.renderClientResults();
  }

  private renderClientResults(): void {
    const list = this.clientOverlayEl.querySelector<HTMLElement>("#client-results-list");
    if (!list) return;

    list.innerHTML = this.customers
      .map(
        (c) => `
      <button type="button" class="client-card" style="cursor:pointer; display:flex; align-items:center; gap:8px; padding:8px 14px; border-radius:20px; border:1px solid var(--paper-line); background:#fff;" data-id="${c.id}">
        <div class="avatar" style="background:${this.avatarColorFor(c.id)}; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:700; font-size:9.5px; flex-shrink:0;">${this.getCustomerInitials(c.label)}</div>
        <div class="cname" style="font-size:11.5px; font-weight:700;">${c.label}</div>
      </button>
    `
      )
      .join("");

    list.querySelectorAll<HTMLElement>(".client-card").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.id;
        if (id) this.selectCustomer(id);
      });
    });
  }

  private selectCustomer(id: string): void {
    const customer = this.customers.find((c) => c.id === id);
    if (!customer) return;
    this.selectedCustomer = customer;
    this.renderClientBlock();
    this.resetClientSheet();
  }

  private resetClientSheet(): void {
    this.clientOverlayEl.innerHTML = ``;
  }
}
