import 'tek-ms-ds/dist/style.css';
import { RecapSheet, type Customer, type RecapItem } from './Recap';

const app = document.querySelector<HTMLDivElement>('#app')!;
const recapSheet = new RecapSheet(app);

const customers: Customer[] = [
  { id: 'ENFANT_HOMME', label: 'Garçon' },
  { id: 'ENFANT_FEMME', label: 'Fille' },
  { id: 'ADO_HOMME', label: 'Ado' },
  { id: 'ADO_FEMME', label: 'Adolescente' },
  { id: 'ADULTE_HOMME', label: 'Homme' },
  { id: 'ADULTE_FEMME', label: 'Femme' },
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
  defaultCustomer: { id: 'ENFANT_HOMME', label: 'Garçon' },
  onConfirm: (items, customer) => {
    console.log('vente confirmée', items, customer);
  },
  onCancel: (items) => {
    console.log('modifié', items);
  },
  selectedCustomer: (customer: Customer) => {
    console.log(customer)
  }
});
