import 'tek-ms-ds/dist/style.css';
import { RecapSheet } from './Recap';

const app = document.querySelector<HTMLDivElement>('#app')!;

const recapSheet = new RecapSheet(app);

recapSheet.render({
  cart: [
    { name: 'Crème hydratante', price: 2500, qty: 2, icon: '🧴' },
    { name: 'Vitamines C', price: 3000, qty: 1, icon: '💊' },
  ],
  onConfirm: () => console.log('vente confirmée'),
  onCancel: () => console.log('modifié'),
  onRemove: (idx) => console.log('supprimé', idx),
});
