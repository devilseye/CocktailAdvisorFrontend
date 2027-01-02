import {describe, beforeEach, it, expect, afterEach} from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaBarwareDetailsComponent } from './ca-barware-details.component';
import { ApiRoutes } from '../../ca-shared/model/routes';

describe('CaBarwareDetailsComponent', () => {
  let fixture: ComponentFixture<CaBarwareDetailsComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CaBarwareDetailsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaBarwareDetailsComponent);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    fixture.detectChanges();
    http.expectOne(ApiRoutes.getBarwares).flush([]);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.barwares).toEqual([]);
  });

  it('requests the existing mock resource and renders its result', async () => {
    fixture.detectChanges();
    const request = http.expectOne(ApiRoutes.getBarwares);
    expect(request.request.method).toBe('GET');
    request.flush([{id:'b1',name:'Test barware',imageLink:'',description:'Test description'}]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.barwares).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Test barware');
  });
});
