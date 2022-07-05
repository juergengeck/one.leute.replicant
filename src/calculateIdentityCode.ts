import type {SHA256IdHash} from '@refinio/one.core/lib/util/type-checks';
import type {Person} from '@refinio/one.core/lib/recipes';

/**
 * Calculate the identity code based on the person id of the person.
 *
 * @param personId
 * @returns A 12 digit decimal number (possibly with leading zeros) is returned as string.
 */
export function calculateIdentityCode(personId: SHA256IdHash<Person>): string {
    const n = BigInt(`0x${personId}`);
    return (n % 1000000000000n).toString().padStart(12, '0');
}
