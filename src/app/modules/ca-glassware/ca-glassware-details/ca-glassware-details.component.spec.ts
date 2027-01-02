import {describe, beforeEach, it, expect, afterEach} from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaGlasswareDetailsComponent } from './ca-glassware-details.component';
import { ApiRoutes } from '../../ca-shared/model/routes';

describe('CaGlasswareDetailsComponent', () => {
  let fixture: ComponentFixture<CaGlasswareDetailsComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CaGlasswareDetailsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaGlasswareDetailsComponent);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    fixture.detectChanges();
    http.expectOne(ApiRoutes.getGlasswares).flush([]);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.glasswares).toEqual([]);
  });

  it('requests the existing mock resource and renders its result', async () => {
    fixture.detectChanges();
    const request = http.expectOne(ApiRoutes.getGlasswares);
    expect(request.request.method).toBe('GET');
    request.flush([{id:'g1',name:'Test glassware',imageLink:'',description:'Test description'}]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.glasswares).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Test glassware');
  });
});
