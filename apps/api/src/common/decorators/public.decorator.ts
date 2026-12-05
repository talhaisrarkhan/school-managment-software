import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Opt a route out of the global sign-in requirement. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
