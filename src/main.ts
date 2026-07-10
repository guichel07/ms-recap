import 'tek-ms-ds/dist/style.css';
import { RecapSheet } from './Recap';

const app = document.querySelector<HTMLDivElement>('#app')!;

const recapSheet = new RecapSheet(app);

recapSheet.render({
  cart: [
    {
      id: '1',
      category: 'santé',
      color: '',
      name: 'Crème hydratante',
      price: 2500,
      quantity: 2,
      icon: '🧴',
    },
    {
      id: '1',
      category: 'santé',
      color: '',
      name: 'Vitamines C',
      price: 3000,
      quantity: 1,
      icon: '💊',
    },
  ],
  onConfirm: () => console.log('vente confirmée'),
  onCancel: () => console.log('modifié'),
  onRemove: (idx) => console.log('supprimé', idx),
});
