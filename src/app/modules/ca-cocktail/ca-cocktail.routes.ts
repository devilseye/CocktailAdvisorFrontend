import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router, Routes } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CaCocktailDetailsComponent } from './ca-cocktail-details/ca-cocktail-details.component';
import { CaCocktailsPanelComponent } from './ca-cocktails-panel/ca-cocktails-panel.component';
import { CaCocktailsPanelService } from './ca-cocktails-panel/ca-cocktails-panel.service';
import { CaCocktail } from './model/ca-cocktail.model';

// Existing mock data only. The real API and UX are intentionally deferred.
export const resolveMockCocktail: ResolveFn<CaCocktail | RedirectCommand> = (route) => {
  const router = inject(Router);
  const fallback = () => new RedirectCommand(router.parseUrl('/cocktails'));
  return inject(CaCocktailsPanelService).loadCocktails().pipe(
    map(cocktails => cocktails.find(cocktail => cocktail.id === route.paramMap.get('id')) ?? fallback()),
    catchError(() => of(fallback())),
  );
};

export const cocktailRoutes: Routes = [
  { path: '', component: CaCocktailsPanelComponent },
  {
    path: ':id',
    component: CaCocktailDetailsComponent,
    providers: [CaCocktailsPanelService],
    resolve: { cocktail: resolveMockCocktail },
  },
];
