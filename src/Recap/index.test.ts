// @vitest-environment jsdom
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { RecapSheet } from './index';
import type { RenderInterfaceRecap, Customer } from './index';

vi.mock('../constants', () => ({
  fmt: (value: number) => `${value} F`,
}));

describe('RecapSheet Component (ms-recap)', () => {
  let recapSheet: RecapSheet;
  let container: HTMLElement;
  let mockData: RenderInterfaceRecap;
  let mockCustomers: Customer[];

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    document.body.appendChild(container);

    recapSheet = new RecapSheet(container);

    mockCustomers = [
      { firstname: 'Fatou', lastname: 'Diallo', phone: '+242 77 234 56 78' },
      { firstname: 'Aïcha', lastname: 'Ndiaye', phone: '+242 76 901 22 10' },
    ];

    mockData = {
      items: [
        {
          id: '1',
          category: 'santé',
          color: '',
          icon: '👕',
          name: 'Wax Maman',
          quantity: 2,
          price: 4500,
        },
        {
          id: '2',
          category: 'santé',
          color: '',
          icon: '👗',
          name: 'Bazin Riche',
          quantity: 1,
          price: 6000,
        },
      ],
      customers: mockCustomers,
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
      onCustomerChange: vi.fn(),
    };
  });

  afterEach(() => {
    // Les overlays client/nouveau-client sont attachés directement au body
    // par RecapSheet (pattern ClientBar) : on nettoie pour ne pas polluer
    // le test suivant.
    document.body.innerHTML = '';
  });

  test('Should calculate accumulated total and render each item row correctly', () => {
    recapSheet.render(mockData);

    const rows = container.querySelectorAll('.recap-row');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('.amt')?.textContent).toBe('4500 F');
    expect(rows[1].querySelector('.amt')?.textContent).toBe('6000 F');

    const totalBoxAmount = container.querySelector('.recap-total-box .amt');
    expect(totalBoxAmount?.textContent).toBe('15000 F');
  });

  test('Should call onCancel when clicking the modify/cancel button', () => {
    recapSheet.render(mockData);

    const btnCancel = container.querySelector(
      '#recap-btn-cancel'
    ) as HTMLButtonElement;
    expect(btnCancel).not.toBeNull();

    btnCancel.click();
    expect(mockData.onCancel).toHaveBeenCalledTimes(1);
    expect(mockData.onCancel).toHaveBeenCalledWith(mockData.items);
  });

  test('Should disable the confirm button while no customer is selected', () => {
    recapSheet.render(mockData);

    const btnConfirm = container.querySelector(
      '#recap-btn-confirm'
    ) as HTMLButtonElement;
    expect(btnConfirm).not.toBeNull();
    expect(btnConfirm.disabled).toBe(true);
  });

  test('Should show "Aucun client identifié" when no customer is selected', () => {
    recapSheet.render(mockData);

    const block = container.querySelector('#recap-client-block');
    expect(block?.textContent).toContain('Aucun client identifié');
  });

  test('Should open the client search sheet when clicking "Choisir un client"', () => {
    recapSheet.render(mockData);

    const chooseBtn = container.querySelector(
      '#recap-btn-choose-client'
    ) as HTMLButtonElement;
    expect(chooseBtn).not.toBeNull();
    chooseBtn.click();

    // La sheet de recherche client est attachée au body, pas à `container`.
    const clientCards = document.body.querySelectorAll('.client-card');
    expect(clientCards.length).toBe(mockCustomers.length);
  });

  test('Should filter customers by name when typing in the search input', () => {
    recapSheet.render(mockData);

    const chooseBtn = container.querySelector(
      '#recap-btn-choose-client'
    ) as HTMLButtonElement;
    chooseBtn.click();

    const searchInput = document.body.querySelector(
      '#client-search-input'
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();

    searchInput.value = 'fatou';
    searchInput.dispatchEvent(new Event('input'));

    const clientCards = document.body.querySelectorAll('.client-card');
    expect(clientCards.length).toBe(1);
    expect(clientCards[0].querySelector('.cname')?.textContent).toBe(
      'Fatou Diallo'
    );
  });

  test('Should select a customer, update the client block and enable confirm button', () => {
    recapSheet.render(mockData);

    const chooseBtn = container.querySelector(
      '#recap-btn-choose-client'
    ) as HTMLButtonElement;
    chooseBtn.click();

    const firstCard = document.body.querySelector(
      '.client-card'
    ) as HTMLElement;
    expect(firstCard).not.toBeNull();
    firstCard.click();

    expect(mockData.onCustomerChange).toHaveBeenCalledTimes(1);
    expect(mockData.onCustomerChange).toHaveBeenCalledWith(mockCustomers[0]);

    const block = container.querySelector('#recap-client-block');
    expect(block?.textContent).toContain('Fatou Diallo');

    const btnConfirm = container.querySelector(
      '#recap-btn-confirm'
    ) as HTMLButtonElement;
    expect(btnConfirm.disabled).toBe(false);

    // La sheet de recherche client doit être refermée après sélection.
    expect(document.body.querySelector('.client-card')).toBeNull();
  });

  test('Should call onConfirm with items and selected customer when clicking confirm', () => {
    recapSheet.render(mockData);

    const chooseBtn = container.querySelector(
      '#recap-btn-choose-client'
    ) as HTMLButtonElement;
    chooseBtn.click();

    const firstCard = document.body.querySelector(
      '.client-card'
    ) as HTMLElement;
    firstCard.click();

    const btnConfirm = container.querySelector(
      '#recap-btn-confirm'
    ) as HTMLButtonElement;
    btnConfirm.click();

    expect(mockData.onConfirm).toHaveBeenCalledTimes(1);
    expect(mockData.onConfirm).toHaveBeenCalledWith(
      mockData.items,
      mockCustomers[0]
    );
  });

  test('Should remove an item from the recap when clicking its delete button', () => {
    recapSheet.render(mockData);

    const delButtons = container.querySelectorAll('.del');
    expect(delButtons.length).toBe(2);

    (delButtons[0] as HTMLButtonElement).click();

    const rows = container.querySelectorAll('.recap-row');
    expect(rows.length).toBe(1);

    const totalBoxAmount = container.querySelector('.recap-total-box .amt');
    expect(totalBoxAmount?.textContent).toBe('6000 F');
  });

  test('Should close the recap sheet when removing the last item', () => {
    recapSheet.render(mockData);

    const delButtons = container.querySelectorAll('.del');
    (delButtons[0] as HTMLButtonElement).click();
    (container.querySelectorAll('.del')[0] as HTMLButtonElement).click();

    expect(container.innerHTML).toBe('');
  });
});
