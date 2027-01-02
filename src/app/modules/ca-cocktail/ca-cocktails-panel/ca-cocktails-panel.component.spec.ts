import {describe, beforeEach, it, expect, afterEach} from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaCocktailsPanelComponent } from './ca-cocktails-panel.component';
import { ApiRoutes } from '../../ca-shared/model/routes';

describe('CaCocktailsPanelComponent', () => {
  let fixture: ComponentFixture<CaCocktailsPanelComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CaCocktailsPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaCocktailsPanelComponent);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    fixture.detectChanges();
    http.expectOne(ApiRoutes.getCocktails).flush([]);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.cocktails).toEqual([]);
  });

  it('requests the existing mock resource and renders its result', async () => {
    fixture.detectChanges();
    const request = http.expectOne(ApiRoutes.getCocktails);
    expect(request.request.method).toBe('GET');
    request.flush([{id:'c1',name:'Test cocktail',description:'Test description',receiptSteps:[],glassware:{id:'g1',name:'Test glassware',imageLink:'',description:''},categories:[],imageLink:''}]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.cocktails).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Test cocktail');
  });
});
