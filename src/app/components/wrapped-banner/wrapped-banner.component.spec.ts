import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthenticationService } from '../../services/authentication.service';
import { WrapMusicService } from '../../services/wrap-music.service';
import { WrapWrapperService } from '../../services/wrapper-services/wrap-wrapper.service';
import { WrappedBannerComponent } from './wrapped-banner.component';

@Component({ template: '' })
class EmptyPageComponent {}

describe('WrappedBannerComponent', () => {
  const originalEnvironment = { ...environment };
  let fixture: ComponentFixture<WrappedBannerComponent>;
  let element: HTMLElement;
  let router: Router;
  let hasToken: boolean;
  let authStateChanged: Subject<void>;
  let getYears: jasmine.Spy;
  let music: { autoplay: jasmine.Spy; setEnabled: jasmine.Spy };

  beforeEach(() => {
    localStorage.clear();
    hasToken = true;
    authStateChanged = new Subject();
    music = jasmine.createSpyObj('WrapMusicService', ['autoplay', 'setEnabled']);
    getYears = jasmine.createSpy('getYears').and.returnValue(of([new Date().getFullYear()]));
    environment.wrappedEnabled = true;
    environment.wrappedBannerEnabled = true;
    environment.wrappedBannerMonths = [new Date().getMonth()];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: EmptyPageComponent }]),
        {
          provide: AuthenticationService,
          useValue: { hasValidToken: () => hasToken, authStateChanged },
        },
        { provide: WrapWrapperService, useValue: { getYears } },
        { provide: WrapMusicService, useValue: music },
      ],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    fixture?.destroy();
    Object.assign(environment, originalEnvironment);
    localStorage.clear();
  });

  async function openAt(url: string): Promise<void> {
    await router.navigateByUrl(url);
    fixture = TestBed.createComponent(WrappedBannerComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  }

  const overlay = () => element.querySelector('[role="dialog"]');
  const pill = () => element.querySelector('a.pill');
  const click = async (testId: string) => {
    (element.querySelector(`[data-testid="${testId}"]`) as HTMLElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('covers the home page in the wrap month', async () => {
    await openAt('/');
    expect(overlay()).not.toBeNull();
    expect(pill()).toBeNull();
  });

  it('recognizes the home page after the login redirect', async () => {
    await openAt('/?code=abc&state=xyz');
    expect(overlay()).not.toBeNull();
  });

  it('only shows a link on other pages', async () => {
    await openAt('/orders');
    expect(overlay()).toBeNull();
    expect(pill()!.getAttribute('href')).toBe(environment.wrappedUrl);
  });

  it('shows nothing on the wrap page itself', async () => {
    await openAt(environment.wrappedUrl);
    expect(element.textContent!.trim()).toBe('');
  });

  it('follows the navigation', async () => {
    await openAt('/orders');
    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(overlay()).not.toBeNull();
  });

  it('starts the presentation with music', async () => {
    await openAt('/');
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    await click('wrap-start-music');
    expect(music.setEnabled).toHaveBeenCalledWith(true);
    expect(music.autoplay).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith([environment.wrappedUrl], {
      queryParams: { play: true },
    });
    expect(overlay()).toBeNull();
  });

  it('starts the presentation without music', async () => {
    await openAt('/');
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    await click('wrap-start');
    expect(music.setEnabled).toHaveBeenCalledWith(false);
    expect(navigate).toHaveBeenCalled();
  });

  it('does not come back this month once it was dismissed', async () => {
    await openAt('/');
    await click('wrap-later');
    expect(overlay()).toBeNull();
    expect(pill()).not.toBeNull();
    fixture.destroy();
    await openAt('/');
    expect(overlay()).toBeNull();
  });

  it('can be dismissed with escape', async () => {
    await openAt('/');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(overlay()).toBeNull();
  });

  it('can be dismissed even if the browser blocks storage', async () => {
    spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
    await openAt('/');
    await click('wrap-later');
    expect(overlay()).toBeNull();
  });

  it('shows nothing outside the wrap months', async () => {
    environment.wrappedBannerMonths = [(new Date().getMonth() + 1) % 12];
    await openAt('/');
    expect(element.textContent!.trim()).toBe('');
    expect(getYears).not.toHaveBeenCalled();
  });

  it('shows nothing if the wrap is disabled', async () => {
    environment.wrappedEnabled = false;
    await openAt('/');
    expect(element.textContent!.trim()).toBe('');
  });

  it('shows only the link if the overlay is disabled', async () => {
    environment.wrappedBannerEnabled = false;
    await openAt('/');
    expect(overlay()).toBeNull();
    expect(pill()).not.toBeNull();
  });

  it('waits for the login', async () => {
    hasToken = false;
    await openAt('/');
    expect(element.textContent!.trim()).toBe('');
    hasToken = true;
    authStateChanged.next();
    fixture.detectChanges();
    expect(overlay()).not.toBeNull();
  });

  it('does not announce a wrap to users without orders this year', async () => {
    getYears.and.returnValue(of([new Date().getFullYear() - 1]));
    await openAt('/');
    expect(element.textContent!.trim()).toBe('');
  });

  it('shows nothing if the years cannot be loaded', async () => {
    getYears.and.returnValue(throwError(() => new Error('offline')));
    await openAt('/');
    expect(element.textContent!.trim()).toBe('');
  });
});
