import type { QuestionnaireResponses } from 'one.models/lib/recipes/QuestionnaireRecipes/QuestionnaireResponseRecipes';
import {transformToRestQuestionnaireResponse} from '../lib/rest/utils/channelUtils';
import chai from 'chai';

describe('Transform test', () => {
    it('should transform the object', async () => {
        const result = transformToRestQuestionnaireResponse(questionnareResponses);
        chai.expect(result.response[0].item.length).to.be.equal(7);
    });
});

const questionnareResponses: QuestionnaireResponses = {
    $type$: 'QuestionnaireResponses',
    name: 'name',
    type: 'type',
    response: [
        {
            resourceType: 'QuestionnaireResponse',
            questionnaire: 'http://uk-erlangen.de/freeda/questionnaire/I_de',
            status: 'completed',
            item: [
                {
                    linkId: 'dateTestOfInf',
                    answer: [
                        {
                            valueDate: '2020-15-07T00:10'
                        }
                    ],
                    item: [
                        {
                            linkId: 'dateTestOfInf',
                            answer: [
                                {
                                    valueDate: '2020-15-07T00:10'
                                }
                            ]
                        },
                        {
                            linkId: 'howTestOfInf',
                            answer: [
                                {
                                    valueCoding: {
                                        system:
                                            'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                        version: '1.0',
                                        code: '1'
                                    }
                                }
                            ]
                        },
                        {
                            linkId: 'cuInfYNU',
                            answer: [
                                {
                                    valueCoding: {
                                        system:
                                            'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                        version: '1.0',
                                        code: '1'
                                    }
                                }
                            ],
                            item: [
                                {
                                    linkId: 'dateTestOfInf',
                                    answer: [
                                        {
                                            valueDate: '2020-15-07T00:10'
                                        }
                                    ]
                                },
                                {
                                    linkId: 'howTestOfInf',
                                    answer: [
                                        {
                                            valueCoding: {
                                                system:
                                                    'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                                version: '1.0',
                                                code: '1'
                                            }
                                        }
                                    ]
                                },
                                {
                                    linkId: 'cuInfYNU',
                                    answer: [
                                        {
                                            valueCoding: {
                                                system:
                                                    'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                                version: '1.0',
                                                code: '1'
                                            }
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },
                {
                    linkId: 'howTestOfInf',
                    answer: [
                        {
                            valueCoding: {
                                system:
                                    'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                version: '1.0',
                                code: '1'
                            }
                        }
                    ]
                },
                {
                    linkId: 'cuInfYNU',
                    answer: [
                        {
                            valueCoding: {
                                system:
                                    'http://uk-erlangen.de/freeda/valueCoding/NasopharyngealBlood_de',
                                version: '1.0',
                                code: '1'
                            }
                        }
                    ]
                }
            ]
        }
    ]
};
