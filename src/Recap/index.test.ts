// @vitest-environment jsdom
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { RecapSheet } from './index';
import type { RenderInterfaceRecap } from './index';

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
          id: '1',
          category: 'santé',
          color: '',
          icon: '👗',
          name: 'Bazin Riche',
          quantity: 1,
          price: 6000,
        },
      ],
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
    };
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
      '#btn-cancel'
    ) as HTMLButtonElement;
    expect(btnCancel).not.toBeNull();

    btnCancel.click();

    expect(mockData.onCancel).toHaveBeenCalledTimes(1);
  });

});
