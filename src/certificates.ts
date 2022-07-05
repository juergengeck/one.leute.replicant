import {
    certifyRelation,
    isRelationCertifiedBy,
    relationsCertifiedForPerson1By
} from 'one.models/lib/misc/Certificate';
import type {SHA256IdHash} from '@refinio/one.core/lib/util/type-checks';
import type {Person} from '@refinio/one.core/lib/recipes';

let clinicIdInternal: SHA256IdHash<Person> | undefined;
const appName = 'artemis';
const relations = {
    isDoctorAt: 'isDoctorAt',
    isPatientOf: 'isPatientOf',
    isFamilyMemberOf: 'isFamilyMemberOf'
} as const;

/**
 * This identifier must be set to the clinics identity.
 *
 * @param clinicId
 */
export function setClinicId(clinicId: SHA256IdHash<Person>) {
    clinicIdInternal = clinicId;
}

/**
 * Certify the passed person as doctor of the clinic.
 *
 * The issuer is 'me', so this makes only sense on the replicant.
 *
 * @param person
 */
export async function certifyAsDoctor(person: SHA256IdHash<Person>): Promise<void> {
    await certifyRelation(person, clinicId(), relations.isDoctorAt, appName);
}

/**
 * Certify the passed person as patient of a doctor.
 *
 * The issuer is 'me', so this makes only sense on the replicant.
 *
 * @param person
 * @param doctor
 */
export async function certifyAsDoctorsPatient(
    person: SHA256IdHash<Person>,
    doctor: SHA256IdHash<Person>
): Promise<void> {
    if (!(await isDoctor(doctor))) {
        throw new Error('The doctor you passed as argument is not a doctor.');
    }
    await certifyRelation(person, doctor, relations.isPatientOf, appName);
}

export async function certifyAsPatientsFamilyMember(
    person: SHA256IdHash<Person>,
    patient: SHA256IdHash<Person>
): Promise<void> {
    await certifyRelation(person, patient, relations.isFamilyMemberOf, appName);
}

/**
 * Check if this person is certified as doctor.
 *
 * This will check if the clinic issued a certificate for this role.
 *
 * @param person
 */
export async function isDoctor(person: SHA256IdHash<Person>): Promise<boolean> {
    return isRelationCertifiedBy(clinicId(), person, clinicId(), relations.isDoctorAt, appName);
}

/**
 * Check if this person is a patient of this doctor.
 *
 * This will check if the clinic issued a certificate for this role.
 *
 * @param person
 */
export async function isPatient(person: SHA256IdHash<Person>): Promise<boolean> {
    const relCerts = await relationsCertifiedForPerson1By(
        clinicId(),
        person,
        relations.isPatientOf,
        appName
    );
    return relCerts.length > 0;
}

/**
 * Check if this person is a patient of the specified doctor.
 *
 * @param person
 * @param doctor
 */
export async function isPatientOf(
    person: SHA256IdHash<Person>,
    doctor: SHA256IdHash<Person>
): Promise<boolean> {
    return isRelationCertifiedBy(clinicId(), person, doctor, relations.isPatientOf, appName);
}

/**
 * Obtain the clinicId if set, otherwise throw.
 */
function clinicId(): SHA256IdHash<Person> {
    if (clinicIdInternal === undefined) {
        throw new Error('Clinic id has not been set, so no checks are possible.');
    }
    return clinicIdInternal;
}
