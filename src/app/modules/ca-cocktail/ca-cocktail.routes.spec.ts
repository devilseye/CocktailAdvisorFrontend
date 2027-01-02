import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRoutes } from '../ca-shared/model/routes';
import { cocktailRoutes } from './ca-cocktail.routes';
import { CaCocktailDetailsComponent } from './ca-cocktail-details/ca-cocktail-details.component';
import { CaCocktail } from './model/ca-cocktail.model';

describe('existing mock cocktail routes', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const mock: CaCocktail = {
    id: '1', name: 'Test cocktail', description: 'Test description', imageLink: '',
    receiptSteps: [], categories: [],
    glassware: {id:'g',name:'Test glass',imageLink:'',description:''},
    preparationMethod:{id:'m',name:'Test method',description:''},
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{path:'cocktails',children:cocktailRoutes}], withComponentInputBinding()),
        provideHttpClient(), provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  async function pendingMockRequest(): Promise<TestRequest> {
    let request!: TestRequest;
    await vi.waitFor(() => { request = http.expectOne(ApiRoutes.getCocktails); });
    return request;
  }

  it('loads and binds an existing ID at the original nested URL', async () => {
    const navigation = harness.navigateByUrl('/cocktails/1', CaCocktailDetailsComponent);
    (await pendingMockRequest()).flush([mock]);
    const details = await navigation;
    expect(details.cocktail.id).toBe('1');
    expect(harness.routeNativeElement?.textContent).toContain('Test cocktail');
  });

  it('redirects unknown ID to the existing list rather than rendering an undefined input', async () => {
    const navigation = harness.navigateByUrl('/cocktails/unknown');
    (await pendingMockRequest()).flush([mock]);
    await navigation;
    http.expectOne(ApiRoutes.getCocktails).flush([]);
    expect(TestBed.inject(Router).url).toBe('/cocktails');
  });
});
