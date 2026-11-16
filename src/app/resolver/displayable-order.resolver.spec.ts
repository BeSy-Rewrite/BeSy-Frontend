import { TestBed } from '@angular/core/testing';

import { DisplayableOrderResolver } from './displayable-order.resolver';

describe('OrderResolver', () => {
  let resolver: DisplayableOrderResolver;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    resolver = TestBed.inject(DisplayableOrderResolver);
  });

  it('should be created', () => {
    expect(resolver).toBeTruthy();
  });
});
