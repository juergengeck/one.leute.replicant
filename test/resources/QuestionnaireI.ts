import type {Questionnaire} from 'one.models/lib/models/QuestionnaireModel';

export const QuestionnaireI: Questionnaire = {
    resourceType: 'Questionnaire',
    language: 'de',
    url: 'http://uk-erlangen.de/freeda/questionnaire/I_de',
    name: 'I',
    status: 'active',
    item: [
        {
            linkId: 'dateTestOfInf',
            prefix: 'I1',
            text: 'Wann wurden Sie auf eine SARS-CoV-2-Infektion getestet?',
            type: 'date'
        },
        {
            linkId: 'howTestOfInf',
            prefix: 'I2',
            text: 'Wie sind Sie positiv auf eine SARS-CoV-2- Infektion getestet worden?',
            type: 'choice',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                        version: '1.0',
                        code: '1',
                        display: 'Rachen- oder Nasenabstrich'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                        version: '1.0',
                        code: '2',
                        display: 'Blut-Test'
                    }
                }
            ]
        },
        {
            linkId: 'cuInfYNU',
            prefix: 'I3',
            text: 'Sind Sie aktuell aufgrund der SARS-CoV-2- Infektion in stationärer Behandlung?',
            type: 'choice',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '999',
                        display: 'Weiß nicht'
                    }
                }
            ]
        },
        {
            linkId: 'I4_0',
            prefix: 'I4_0',
            text: 'Auf welcher Art von Station werden Sie behandelt? (Mehrfachnennungen möglich)',
            type: 'group',
            enableWhen: [
                {
                    question: 'cuInfYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ],
            item: [
                {
                    linkId: 'intensiveCUYNU',
                    prefix: 'I4_1',
                    text: 'Intensivstation',
                    type: 'choice',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'isolInfCUYNU',
                    prefix: 'I4_2',
                    text: 'Isolierstation oder Infektionsstation',
                    type: 'choice',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'otherCU_txt',
                    prefix: 'I4_3',
                    text: 'others',
                    required: false,
                    type: 'string'
                }
            ]
        },
        {
            linkId: 'symptomesYNU',
            prefix: 'I5',
            text: 'Leiden Sie aktuell unter Beschwerden?',
            type: 'choice',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '999',
                        display: 'Weiß nicht'
                    }
                }
            ]
        },
        {
            linkId: 'I6_0',
            prefix: 'I6_0',
            text: 'Unter welchen der folgenden Beschwerden leiden Sie? (Mehrfachnennung möglich)',
            type: 'group',
            enableWhen: [
                {
                    question: 'symptomesYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ],
            item: [
                {
                    linkId: 'fever',
                    prefix: 'I6_1',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/fever_de',
                                version: '1.0',
                                code: '1',
                                display: 'Fieber (über 38,5 °C)'
                            }
                        }
                    ]
                },
                {
                    linkId: 'headache',
                    prefix: 'I6_2',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/headache_de',
                                version: '1.0',
                                code: '1',
                                display: 'Kopf- bzw. Gliederschmerzen'
                            }
                        }
                    ]
                },
                {
                    linkId: 'musclePain',
                    prefix: 'I6_3',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/muscle_de',
                                version: '1.0',
                                code: '1',
                                display: 'Muskel- und Gelenkschmerzen'
                            }
                        }
                    ]
                },
                {
                    linkId: 'shortnessOfBreath',
                    prefix: 'I6_4',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/breath_de',
                                version: '1.0',
                                code: '1',
                                display: 'Kurzatmigkeit/Atemlosigkeit'
                            }
                        }
                    ]
                },
                {
                    linkId: 'dryCough',
                    prefix: 'I6_5',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/DryCough_de',
                                version: '1.0',
                                code: '1',
                                display: 'Trockener Husten'
                            }
                        }
                    ]
                },
                {
                    linkId: 'cough',
                    prefix: 'I6_6',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/cough_de',
                                version: '1.0',
                                code: '1',
                                display: 'Husten (mit Auswurf)'
                            }
                        }
                    ]
                },
                {
                    linkId: 'tasteDisorder',
                    prefix: 'I6_7',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/taste_de',
                                version: '1.0',
                                code: '1',
                                display: 'Geruchs- bzw. Geschmacksstörungen'
                            }
                        }
                    ]
                },
                {
                    linkId: 'nausea',
                    prefix: 'I6_8',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/nausea_de',
                                version: '1.0',
                                code: '1',
                                display: 'Übelkeit'
                            }
                        }
                    ]
                },
                {
                    linkId: 'vomiting',
                    prefix: 'I6_9',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/vomiting_de',
                                version: '1.0',
                                code: '1',
                                display: 'Erbrechen'
                            }
                        }
                    ]
                },
                {
                    linkId: 'abdomPain',
                    prefix: 'I6_10',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/abdom_de',
                                version: '1.0',
                                code: '1',
                                display: 'Bauchschmerzen'
                            }
                        }
                    ]
                },
                {
                    linkId: 'diarrhea',
                    prefix: 'I6_11',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/diarrhea_de',
                                version: '1.0',
                                code: '1',
                                display: 'Durchfall'
                            }
                        }
                    ]
                },
                {
                    linkId: 'fatigue',
                    prefix: 'I6_12',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/fatigue_de',
                                version: '1.0',
                                code: '1',
                                display: 'Müdigkeit'
                            }
                        }
                    ]
                },
                {
                    linkId: 'dificultyConc',
                    prefix: 'I6_13',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system:
                                    'http://uk-erlangen.de/freeda/valueCoding/DifficutlyConcentrating_de',
                                version: '1.0',
                                code: '1',
                                display: 'Mir fällt es schwer mich zu konzentrieren'
                            }
                        }
                    ]
                },
                {
                    linkId: 'otherSymptomes_txt',
                    prefix: 'I6_14',
                    type: 'string',
                    text: 'Andere Beschwerden?',
                    required: false
                }
            ]
        },
        {
            linkId: 'pneumoniaYNU',
            prefix: 'I7',
            type: 'choice',
            text: 'Wurden bei Ihnen eine Lungenentzündung (Pneumonie) diagnostiziert?',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '999',
                        display: 'Weiß nicht'
                    }
                }
            ]
        },
        {
            linkId: 'treatmentYNU',
            prefix: 'I8',
            type: 'choice',
            text: 'Erhalten Sie aktuell aufgrund der SARS-CoV-2-Infektion eine Behandlung?',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '999',
                        display: 'Weiß nicht'
                    }
                }
            ],
            enableWhen: [
                {
                    question: 'cuInfYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ]
        },
        {
            linkId: 'I9_0',
            prefix: 'I9_0',
            text: 'Welche Art von Behandlung erhalten Sie? (Mehrfachnennungen möglich)',
            type: 'group',
            enableWhen: [
                {
                    question: 'treatmentYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ],
            item: [
                {
                    linkId: 'oxygenYNU',
                    prefix: 'I9_1',
                    type: 'choice',
                    text: 'Bekommen Sie Sauerstoff?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'infusionYNU',
                    prefix: 'I9_2',
                    type: 'choice',
                    text: 'Haben Sie eine Infusion bekommen?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'antibioticsYNU',
                    prefix: 'I9_3',
                    type: 'choice',
                    text: 'Erhalten Sie Antibiotika?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'quensylYNU',
                    prefix: 'I9_4',
                    type: 'choice',
                    text: 'Werden Sie mit Quensyl®/Hydroxychloroquin behandelt?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'remdesivirYNU',
                    prefix: 'I9_5',
                    type: 'choice',
                    text: 'Werden Sie mit Remdesivir behandelt?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'intubationYNU',
                    prefix: 'I9_6',
                    type: 'choice',
                    text: 'Wurden Sie künstlich beatmet (Intubation)?',
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '0',
                                display: 'Nein'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '1',
                                display: 'Ja'
                            }
                        },
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                                version: '1.0',
                                code: '999',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                },
                {
                    linkId: 'otherTreatment_txt',
                    prefix: 'I11_0',
                    type: 'string',
                    text:
                        'Nehmen Sie sich bitte noch die Zeit, in folgendes Feld gegebenenfalls auch alle anderen Behandlungen aufgrund Ihrer SARS-CoV-2-Infektion einzutragen:',
                    required: false
                }
            ]
        },
        {
            linkId: 'covStudyYNU',
            prefix: 'I11_1',
            type: 'choice',
            text: 'Nehmen Sie an einer Studie zu einer (neuen) COVID-Therapie teil?',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '999',
                        display: 'Weiß nicht'
                    }
                }
            ]
        },
        {
            linkId: 'I12_0',
            prefix: 'I12_0',
            type: 'group',
            text: 'Was ist der Name der Studie?',
            enableWhen: [
                {
                    question: 'covStudyYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ],
            item: [
                {
                    linkId: 'covStudyName_txt',
                    prefix: 'I12_1',
                    type: 'string',
                    required: false,
                    enableWhen: [
                        {
                            question: 'covStudyNameUk',
                            operator: '=',
                            answerCoding: {
                                code: '1'
                            }
                        }
                    ]
                },
                {
                    linkId: 'covStudyNameUk',
                    prefix: 'I11_2',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/StudyName_de',
                                version: '1.0',
                                code: '1',
                                display: 'Der Name der Studie ist mir unbekannt.'
                            }
                        }
                    ]
                }
            ]
        },
        {
            linkId: 'I13_0',
            prefix: 'I13_0',
            type: 'group',
            text: 'Welche COVID-Therapie oder Medikamente erhalten Sie in dieser Studie?',
            enableWhen: [
                {
                    question: 'covStudyYNU',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ],
            item: [
                {
                    linkId: 'covStudyTherap_txt',
                    prefix: 'I13_1',
                    type: 'string',
                    enableWhen: [
                        {
                            question: 'covStudyTherapUk',
                            operator: '=',
                            answerCoding: {
                                code: '1'
                            }
                        }
                    ],
                    required: false
                },
                {
                    linkId: 'covStudyTherapUk',
                    prefix: 'I13_2',
                    type: 'open-choice',
                    required: false,
                    answerOption: [
                        {
                            valueCoding: {
                                system: 'http://uk-erlangen.de/freeda/valueCoding/DoNotKnow_de',
                                version: '1.0',
                                code: '1',
                                display: 'Weiß nicht'
                            }
                        }
                    ]
                }
            ]
        },
        {
            linkId: 'infEndYN',
            prefix: 'I14_1',
            text:
                'Wurde Ihnen inzwischen mitgeteilt, dass Sie nicht mehr mit SARS-CoV-2 infektiös sind?',
            type: 'choice',
            answerOption: [
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '0',
                        display: 'Nein'
                    }
                },
                {
                    valueCoding: {
                        system: 'http://uk-erlangen.de/freeda/valueCoding/YesNo_de',
                        version: '1.0',
                        code: '1',
                        display: 'Ja'
                    }
                }
            ]
        },
        {
            linkId: 'dateOfInfEnd',
            prefix: 'I14_2',
            text: 'Wann wurde dies Ihnen mitgeteilt? ',
            type: 'date',
            enableWhen: [
                {
                    question: 'infEndYN',
                    operator: '=',
                    answerCoding: {
                        code: '1'
                    }
                }
            ]
        }
    ]
};
