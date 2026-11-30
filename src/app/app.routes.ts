import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { TrackingSettingsComponent } from './components/tracking-settings/tracking-settings.component';
import { ApproveOrdersGuard } from './guards/approve-orders.guard';
import { DefaultGuard } from './guards/default.guard';
import { UnsavedChangesGuard } from './guards/unsaved-changes.guard';
import { CostCentersPageComponent } from './pages/cost-center/cost-center-component/cost-center-page.component';
import { HomepageComponent } from './pages/homepage/homepage.component';
import { NotFoundComponent } from './pages/not-found/not-found.component';
import { CreateOrderPageComponent } from './pages/order/create-order-page/create-order-page.component';
import { EditOrderPageComponent } from './pages/order/edit-order-page/edit-order-page.component';
import { formattedOrderResolver } from './pages/order/editing/formatting/formatted-order.resolver';
import { OrderEditComponent } from './pages/order/editing/order-edit/order-edit.component';
import { OrdersPageComponent } from './pages/order/orders-page/orders-page.component';
import { ViewOrderPageComponent } from './pages/order/view-order-page/view-order-page.component';
import { EditPersonPageComponent } from './pages/persons/edit-person-page/edit-person-page.component';
import { PersonsPageComponent } from './pages/persons/persons-page/persons-page.component';
import { EditSuppliersPageComponent } from './pages/suppliers/edit-suppliers-page/edit-suppliers-page.component';
import { SuppliersPageComponent } from './pages/suppliers/suppliers-page/suppliers-page.component';
import { UnauthorizedComponent } from './pages/unauthorized/unauthorized.component';
import { WrapPageComponent } from './pages/wrap/wrap-page.component';
import { DisplayableOrderResolver } from './resolver/displayable-order.resolver';
import { EditOrderResolver } from './resolver/edit-order.resolver';
import { EditPersonResolver } from './resolver/edit-person.resolver';
import { EditSupplierResolver } from './resolver/edit-supplier.resolver';
import { orderResolver } from './resolver/order.resolver';

export const routes: Routes = [
  {
    path: 'orders/:id/dev',
    component: OrderEditComponent,
    canActivate: [DefaultGuard],
    resolve: {
      order: orderResolver,
      formattedOrder: formattedOrderResolver,
    },
  },
  {
    title: 'BeSy',
    path: '',
    component: HomepageComponent,
  },
  {
    title: 'Einstellungen',
    path: 'settings',
    component: TrackingSettingsComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Mein Wrap',
    path: environment.wrappedUrl.replace(/^\//, ''),
    component: WrapPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Guard Test',
    path: 'default',
    component: HomepageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Approve Orders Test',
    path: 'dekanat',
    component: HomepageComponent,
    canActivate: [DefaultGuard, ApproveOrdersGuard],
  },
  {
    title: 'Bestellung erstellen',
    path: 'orders/create',
    component: CreateOrderPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Bestellungen',
    path: 'orders/:id',
    component: ViewOrderPageComponent,
    resolve: {
      order: DisplayableOrderResolver,
    },
    canActivate: [DefaultGuard],
  },
  {
    title: 'Bestellung bearbeiten',
    path: 'orders/:id/edit',
    component: EditOrderPageComponent,
    resolve: {
      orderData: EditOrderResolver,
    },
    canActivate: [DefaultGuard],
    canDeactivate: [UnsavedChangesGuard],
  },
  {
    title: 'Personen',
    path: 'persons',
    component: PersonsPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Person bearbeiten',
    path: 'persons/:id/edit',
    component: EditPersonPageComponent,
    resolve: {
      personData: EditPersonResolver,
    },
    canActivate: [DefaultGuard],
  },
  {
    title: 'Bestellungen',
    path: 'orders',
    component: OrdersPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Lieferanten',
    path: 'suppliers',
    component: SuppliersPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Lieferant bearbeiten',
    path: 'suppliers/:id/edit',
    component: EditSuppliersPageComponent,
    canActivate: [DefaultGuard],
    resolve: {
      supplierData: EditSupplierResolver,
    },
  },
  {
    title: 'Kostenstellen',
    path: 'cost-centers',
    component: CostCentersPageComponent,
    canActivate: [DefaultGuard],
  },
  {
    title: 'Unauthorisiert',
    path: 'unauthorized',
    component: UnauthorizedComponent,
  },
  {
    title: '404 Not Found',
    path: 'not-found',
    component: NotFoundComponent,
  },
  {
    title: '404 Not Found',
    path: '**',
    component: NotFoundComponent,
  },
];
