import {describe, beforeEach, it, expect, afterEach} from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaPostPanelComponent } from './ca-post-panel.component';
import { ApiRoutes } from '../model/routes';

describe('CaPostPanelComponent', () => {
  let fixture: ComponentFixture<CaPostPanelComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CaPostPanelComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaPostPanelComponent);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    fixture.detectChanges();
    http.expectOne(ApiRoutes.getPosts).flush([]);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.posts).toEqual([]);
  });

  it('requests the existing mock resource and renders its result', async () => {
    fixture.detectChanges();
    const request = http.expectOne(ApiRoutes.getPosts);
    expect(request.request.method).toBe('GET');
    request.flush([{id:'p1', title:'Test post',summary:'Test content',category:'cocktails',imageLink:''}]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.posts).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Test post');
  });
});
