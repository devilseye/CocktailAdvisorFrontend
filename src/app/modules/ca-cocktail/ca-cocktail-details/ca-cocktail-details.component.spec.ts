import {describe, beforeEach, it, expect} from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaCocktailDetailsComponent } from './ca-cocktail-details.component';
import { CaCocktail } from '../model/ca-cocktail.model';

describe('CaCocktailDetailsComponent', () => {
  let fixture: ComponentFixture<CaCocktailDetailsComponent>;
  const mockCocktail: CaCocktail = {
    id: 'c1', name: 'Test cocktail', description: 'Test description',
    receiptSteps: ['Test instruction'],
    preparationMethod: {id: 'm1', name: 'Test method', description: ''},
    glassware: {id: 'g1', name: 'Test glassware', imageLink: '', description: ''},
    categories: [{id: 'cat1', name: 'Test category'}], imageLink: '',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CaCocktailDetailsComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(CaCocktailDetailsComponent);
    fixture.componentRef.setInput('cocktail', mockCocktail);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders its existing input instead of skipping change detection', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain(mockCocktail.name);
    expect(text).toContain(mockCocktail.glassware.name);
    expect(text).toContain(mockCocktail.description);
  });
});
