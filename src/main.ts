import 'tek-ms-ds/dist/style.css';
import { RecapSheet, type Customer, type RecapItem } from './Recap';

const app = document.querySelector<HTMLDivElement>('#app')!;
const recapSheet = new RecapSheet(app);

const customers: Customer[] = [
  { firstname: 'Fatou', lastname: 'Diallo', phone: '+242 77 234 56 78' },
  { firstname: 'Aïcha', lastname: 'Ndiaye', phone: '+242 76 901 22 10' },
  { firstname: 'Mariam', lastname: 'Touré', phone: '+242 70 455 88 02' },
  { firstname: 'Khady', lastname: 'Sow', phone: '+242 78 312 47 65' },
];

const items: RecapItem[] = [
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
    id: '2',
    category: 'santé',
    color: '',
    name: 'Vitamines C',
    price: 3000,
    quantity: 1,
    icon: '💊',
  },
];

recapSheet.render({
  items,
  customers,
  defaultCustomer:   { firstname: 'Fatou', lastname: 'Diallo', phone: '+242 77 234 56 78' },
  onConfirm: (items, customer) => {
    console.log('vente confirmée', items, customer);
  },
  onCancel: (items) => {
    console.log('modifié', items);
  },
  onSaveCustomer: (customer) => {
    console.log('client sélectionné/créé', customer);
  },
  selectedCustomer: (customer) => {
    console.log(customer)
  }
});
