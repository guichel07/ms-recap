// @vitest-environment jsdom
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { RecapSheet } from './index'; // À ajuster selon ton fichier
import type { RenderInterfaceRecap } from './index';

// Mock de la fonction de formatage globale
vi.mock('../constants', () => ({
  fmt: (value: number) => `${value} F`,
}));

describe('RecapSheet Component (ms-recap)', () => {
  let recapSheet: RecapSheet;
  let container: HTMLElement;
  let mockData: RenderInterfaceRecap;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(container);

    recapSheet = new RecapSheet(container);

    mockData = {
      cart: [
        {
          id: '1',
          category: 'santé',
          color: '',
          icon: '👕',
          name: 'Wax Maman',
          quantity: 2,
          price: 4500,
        }, // Total ligne: 9000 F
        {
          id: '1',
          category: 'santé',
          color: '',
          icon: '👗',
          name: 'Bazin Riche',
          quantity: 1,
          price: 6000,
        }, // Total ligne: 6000 F
      ],
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
      onRemove: vi.fn(),
    };
  });

  // TEST 1 : Calcul des totaux et rendu de la liste
  test('Should calculate accumulated total and render each item row correctly', () => {
    recapSheet.render(mockData);

    const rows = container.querySelectorAll('.recap-row');
    expect(rows.length).toBe(2);

    // Vérification des calculs par ligne (qty * price)
    expect(rows[0].querySelector('.amt')?.textContent).toBe('9000 F');
    expect(rows[1].querySelector('.amt')?.textContent).toBe('6000 F');

    // Vérification du grand total global (9000 + 6000 = 15000 F)
    const totalBoxAmount = container.querySelector('.recap-total-box .amt');
    expect(totalBoxAmount?.textContent).toBe('15000 F');
  });

  // TEST 2 : Clic sur la suppression d'un article spécifique (onRemove)
  test('Should call onRemove with the correct index when clicking the item delete button', () => {
    recapSheet.render(mockData);

    const deleteButtons = container.querySelectorAll('.recap-row .del');
    expect(deleteButtons.length).toBe(2);

    // Simulation du clic sur le bouton de suppression du deuxième article (Bazin Riche, index 1)
    (deleteButtons[1] as HTMLButtonElement).click();

    expect(mockData.onRemove).toHaveBeenCalledWith(1);
    expect(mockData.onRemove).toHaveBeenCalledTimes(1);
  });

  // TEST 3 : Clic sur le bouton de modification (onCancel)
  test('Should call onCancel when clicking the modify/cancel button', () => {
    recapSheet.render(mockData);

    const btnCancel = container.querySelector(
      '#btn-cancel'
    ) as HTMLButtonElement;
    expect(btnCancel).not.toBeNull();

    btnCancel.click();

    expect(mockData.onCancel).toHaveBeenCalledTimes(1);
  });

  // // TEST 4 : Clic sur le bouton de confirmation finale (onConfirm)
  // test('Should call onConfirm when clicking the validation button', () => {
  //   recapSheet.render(mockData);

  //   const btnConfirm = container.querySelector(
  //     '#btn-confirm'
  //   ) as HTMLButtonElement;
  //   expect(btnConfirm).not.toBeNull();

  //   btnConfirm.click();

  //   expect(mockData.onConfirm).toHaveBeenCalledTimes(1);
  // });
});
