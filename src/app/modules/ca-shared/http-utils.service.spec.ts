import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it, vi } from 'vitest';
import { HttpUtilsService } from './http-utils.service';

describe('HttpUtilsService', () => {
  it('does not log private response bodies or return them to the caller', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const handler = new HttpUtilsService();
      let received: unknown;
      handler.handleError(new HttpErrorResponse({status:500,error:{private:'not for output'}}))
        .subscribe({error: (error: unknown) => { received = error; }});
      expect(spy).toHaveBeenCalledExactlyOnceWith('Request failed with HTTP status:',500);
      expect(received).toEqual(new Error('Something bad happened; please try again later.'));
    } finally {
      spy.mockRestore();
    }
  });
});
