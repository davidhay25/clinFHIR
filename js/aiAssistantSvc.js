angular.module("sampleApp").service('aiAssistantSvc', function($http) {


    return {

        collapseTerminologyIssues: function (outcome, opts) {
            opts = opts || {};

            var MSG_ID_URL = 'http://hl7.org/fhir/StructureDefinition/operationoutcome-message-id';

            // Message ids emitted by the HL7 validator core (HAPI 6.x adds them as an extension).
            // Check the ids your server actually emits and adjust as needed.
            var ids = [
                'Unknown_Code_in_Version',
                'UNKNOWN_CODESYSTEM',
                'Terminology_TX_System_Unknown',
                'Terminology_TX_Code_Unknown',
                'Terminology_PassThrough_TX_Message',
                'Unable_to_validate_code'
            ].concat(opts.extraIds || []);

            // Fallback text matching (wording varies between HAPI versions)
            var patterns = [
                'unknown code',
                'could not be found, so the code cannot be validated',
                'codesystem is unknown',
                'code system .* (is )?unknown',
                'unable to validate code',
                'unable to (check|validate) .*(code|terminology)',
                'no (such )?code system'
            ].concat(opts.extraPatterns || []);
            if (opts.includeBindingFailures) patterns.push('is not in the value set');
            var textRe = new RegExp(patterns.join('|'), 'i');

            function issueText(i) {
                return (i.details && i.details.text) || i.diagnostics || '';
            }
            function messageId(i) {
                var ext = (i.extension || []).filter(function (e) { return e.url === MSG_ID_URL; })[0];
                return ext && ext.valueString;
            }
            function isNoise(i) {
                if (['error', 'warning', 'information'].indexOf(i.severity) < 0) return false;
                var id = messageId(i);
                if (id && ids.indexOf(id) >= 0) return true;
                return textRe.test(issueText(i));
            }

            var kept = [];
            var noise = [];
            ((outcome && outcome.issue) || []).forEach(function (i) {
                (isNoise(i) ? noise : kept).push(i);
            });

            if (noise.length) {
                // Collect distinct unrecognized codes (system#code), code systems and value sets
                var codes = [];
                var systems = [];
            //    var valueSets = [];
                var systemsWithCodes = {};

                function isTerminologyUrl(u) {
                    return !/\/StructureDefinition\//.test(u); // the profile, not terminology
                }
                function add(list, v) {
                    if (list.indexOf(v) < 0) list.push(v);
                }

                noise.forEach(function (i) {
                    var text = issueText(i);

                    // 1. system#code  (the code runs to whitespace, quote, comma, paren or '|')
                    (text.match(/https?:\/\/[^\s'"),#|]+#[^\s'"),|]+/g) || []).forEach(function (c) {
                        c = c.replace(/[.;:]+$/, ''); // trailing sentence punctuation
                        var sys = c.split('#')[0];
                        if (!isTerminologyUrl(sys) || /\/ValueSet\//.test(sys)) return;
                        systemsWithCodes[sys] = true;
                        add(codes, c);
                    });

                    // 2. bare URLs: value sets, and code systems quoted without a code
                    (text.match(/https?:\/\/[^\s'"),#|]+/g) || []).forEach(function (u) {
                        if (!isTerminologyUrl(u)) return;
                       // if (/\/ValueSet\//.test(u)) add(valueSets, u);
                        else if (!systemsWithCodes[u]) add(systems, u);
                    });
                });
                codes.sort();
                systems.sort();
            //    valueSets.sort();

                var parts = [];
                if (codes.length) parts.push('Codes not recognized by the validator:\n' + codes.join('\n'));
                if (systems.length) parts.push('Code systems not recognized (no code given):\n' + systems.join('\n'));

               // if (valueSets.length) parts.push('Value sets not recognized by the validator:\n' + valueSets.join('\n'));

                if (!parts.length) parts.push('Terminology issues found, but no codes, code systems or value sets could be identified in the messages');

                kept.push({
                    // Never "error": missing terminology shouldn't make the bundle look invalid
                    severity: noise.some(function (i) { return i.severity === 'error'; }) ? 'warning' : 'information',
                    code: 'informational',
                    details: {
                        text: 'Terminology issues collapsed (' + noise.length + ')'
                    },
                    diagnostics: parts.join('\n\n')
                });
            }

            var result = angular.extend({}, outcome, { issue: kept });
            // Non-enumerable so JSON.stringify / angular.toJson still yield a valid OperationOutcome
            Object.defineProperty(result, 'suppressedIssues', { value: noise, enumerable: false });
            return result;
        },


        collapseTerminologyIssuesDEPPP: function (outcome, opts) {
            opts = opts || {};

            var MSG_ID_URL = 'http://hl7.org/fhir/StructureDefinition/operationoutcome-message-id';

            // Message ids emitted by the HL7 validator core (HAPI 6.x adds them as an extension).
            // Check the ids your server actually emits and adjust as needed.
            var ids = [
                'Unknown_Code_in_Version',
                'UNKNOWN_CODESYSTEM',
                'Terminology_TX_System_Unknown',
                'Terminology_TX_Code_Unknown',
                'Terminology_PassThrough_TX_Message',
                'Unable_to_validate_code'
            ].concat(opts.extraIds || []);

            // Fallback text matching (wording varies between HAPI versions)
            var patterns = [
                'unknown code',
                'could not be found, so the code cannot be validated',
                'codesystem is unknown',
                'code system .* (is )?unknown',
                'unable to validate code',
                'unable to (check|validate) .*(code|terminology)',
                'no (such )?code system'
            ].concat(opts.extraPatterns || []);
            if (opts.includeBindingFailures) patterns.push('is not in the value set');
            var textRe = new RegExp(patterns.join('|'), 'i');

            function issueText(i) {
                return (i.details && i.details.text) || i.diagnostics || '';
            }
            function messageId(i) {
                var ext = (i.extension || []).filter(function (e) { return e.url === MSG_ID_URL; })[0];
                return ext && ext.valueString;
            }
            function isNoise(i) {
                if (['error', 'warning', 'information'].indexOf(i.severity) < 0) return false;
                var id = messageId(i);
                if (id && ids.indexOf(id) >= 0) return true;
                return textRe.test(issueText(i));
            }

            var kept = [];
            var noise = [];
            ((outcome && outcome.issue) || []).forEach(function (i) {
                (isNoise(i) ? noise : kept).push(i);
            });

            if (noise.length) {
                // Collect distinct code system and value set URLs mentioned in the collapsed messages
                var systems = [];
                var valueSets = [];
                noise.forEach(function (i) {
                    // Stop at '#' (code) and '|' (version) so only the bare URL is captured
                    (issueText(i).match(/https?:\/\/[^\s'"),#|]+/g) || []).forEach(function (u) {
                        if (/\/StructureDefinition\//.test(u)) return; // the profile, not terminology
                        var list = /\/ValueSet\//.test(u) ? valueSets : systems;
                        if (list.indexOf(u) < 0) list.push(u);
                    });
                });
                systems.sort();
                valueSets.sort();

                var parts = [];
                if (systems.length) parts.push('Code systems not recognized by the validator:\n' + systems.join('\n'));
                if (valueSets.length) parts.push('Value sets not recognized by the validator:\n' + valueSets.join('\n'));
                if (!parts.length) parts.push('Terminology issues found, but no code systems or value sets could be identified in the messages');



                if (parts.length) {
                    kept.push({
                        // Never "error": missing terminology shouldn't make the bundle look invalid
                        severity: noise.some(function (i) { return i.severity === 'error'; }) ? 'warning' : 'information',
                        code: 'informational',
                        details: {
                            text: 'Terminology issues collapsed (' + noise.length + ')'
                        },
                        diagnostics: parts.join('\n\n')   // code systems + value sets
                    });
                }

            }

            var result = angular.extend({}, outcome, { issue: kept });
            // Non-enumerable so JSON.stringify / angular.toJson still yield a valid OperationOutcome
            Object.defineProperty(result, 'suppressedIssues', { value: noise, enumerable: false });
            return result;
        },


        collapseTerminologyIssuesDEPP: function (outcome, opts) {
            opts = opts || {};

            var MSG_ID_URL = 'http://hl7.org/fhir/StructureDefinition/operationoutcome-message-id';

            // Message ids emitted by the HL7 validator core (HAPI 6.x adds them as an extension).
            // Check the ids your server actually emits and adjust as needed.
            var ids = [
                'Unknown_Code_in_Version',
                'UNKNOWN_CODESYSTEM',
                'Terminology_TX_System_Unknown',
                'Terminology_TX_Code_Unknown',
                'Terminology_PassThrough_TX_Message',
                'Unable_to_validate_code'
            ].concat(opts.extraIds || []);

            // Fallback text matching (wording varies between HAPI versions)
            var patterns = [
                'unknown code',
                'could not be found, so the code cannot be validated',
                'codesystem is unknown',
                'code system .* (is )?unknown',
                'unable to validate code',
                'unable to (check|validate) .*(code|terminology)',
                'no (such )?code system'
            ].concat(opts.extraPatterns || []);
            if (opts.includeBindingFailures) patterns.push('is not in the value set');
            var textRe = new RegExp(patterns.join('|'), 'i');

            function issueText(i) {
                return (i.details && i.details.text) || i.diagnostics || '';
            }
            function messageId(i) {
                var ext = (i.extension || []).filter(function (e) { return e.url === MSG_ID_URL; })[0];
                return ext && ext.valueString;
            }
            function isNoise(i) {
                if (['error', 'warning', 'information'].indexOf(i.severity) < 0) return false;
                var id = messageId(i);
                if (id && ids.indexOf(id) >= 0) return true;
                return textRe.test(issueText(i));
            }

            var kept = [];
            var noise = [];
            ((outcome && outcome.issue) || []).forEach(function (i) {
                (isNoise(i) ? noise : kept).push(i);
            });

            if (noise.length) {
                // Collect the distinct code system URLs mentioned in the collapsed messages
                var systems = [];
                noise.forEach(function (i) {
                    (issueText(i).match(/https?:\/\/[^\s'"),]+/g) || []).forEach(function (u) {
                        if (systems.indexOf(u) < 0) systems.push(u);
                    });
                });
                systems.sort();


                let diagnostics = ""
                if (systems.length) {
                    diagnostics = "Code systems not recognized by the validator:\n" + systems.join('\n')
                }

                kept.push({
                    // Never "error": missing terminology shouldn't make the bundle look invalid
                    severity: noise.some(function (i) { return i.severity === 'error'; }) ? 'warning' : 'information',
                    code: 'informational',
                    details: {
                        text: 'Code systems not recognized by the validator:\n' +
                            (systems.length ? systems.join('\n') : '(none identified in the messages)')
                    },
                    diagnostics: diagnostics
                });
            }

            var result = angular.extend({}, outcome, { issue: kept });
            // Non-enumerable so JSON.stringify / angular.toJson still yield a valid OperationOutcome
            Object.defineProperty(result, 'suppressedIssues', { value: noise, enumerable: false });
            return result;
        },


        collapseTerminologyIssuesDEP: function (outcome, opts) {
            opts = opts || {};
            var sampleCount = opts.sampleCount != null ? opts.sampleCount : 3;

            var MSG_ID_URL = 'http://hl7.org/fhir/StructureDefinition/operationoutcome-message-id';

            // Message ids emitted by the HL7 validator core (HAPI 6.x adds them as an extension).
            // Check the ids your server actually emits and adjust as needed.
            var ids = [
                'Unknown_Code_in_Version',
                'UNKNOWN_CODESYSTEM',
                'Terminology_TX_System_Unknown',
                'Terminology_TX_Code_Unknown',
                'Terminology_PassThrough_TX_Message',
                'Unable_to_validate_code'
            ].concat(opts.extraIds || []);

            // Fallback text matching (wording varies between HAPI versions)
            var patterns = [
                'unknown code',
                'could not be found, so the code cannot be validated',
                'codesystem is unknown',
                'code system .* (is )?unknown',
                'unable to validate code',
                'unable to (check|validate) .*(code|terminology)',
                'no (such )?code system'
            ].concat(opts.extraPatterns || []);
            if (opts.includeBindingFailures) patterns.push('is not in the value set');
            var textRe = new RegExp(patterns.join('|'), 'i');

            function issueText(i) {
                return (i.details && i.details.text) || i.diagnostics || '';
            }
            function messageId(i) {
                var ext = (i.extension || []).filter(function (e) { return e.url === MSG_ID_URL; })[0];
                return ext && ext.valueString;
            }
            function where(i) {
                return (i.expression || i.location || ['?'])[0];
            }
            function isNoise(i) {
                if (['error', 'warning', 'information'].indexOf(i.severity) < 0) return false;
                var id = messageId(i);
                if (id && ids.indexOf(id) >= 0) return true;
                return textRe.test(issueText(i));
            }

            var kept = [];
            var noise = [];
            ((outcome && outcome.issue) || []).forEach(function (i) {
                (isNoise(i) ? noise : kept).push(i);
            });

            if (noise.length) {
                // Count affected issues per code system URL mentioned in the messages
                var bySystem = {};
                noise.forEach(function (i) {
                    var urls = issueText(i).match(/https?:\/\/[^\s'"),]+/g) || ['(unspecified)'];
                    urls.filter(function (u, idx) { return urls.indexOf(u) === idx; })
                        .forEach(function (u) { bySystem[u] = (bySystem[u] || 0) + 1; });
                });
                var lines = Object.keys(bySystem)
                    .sort(function (a, b) { return bySystem[b] - bySystem[a]; })
                    .map(function (sys) { return '  ' + sys + ': ' + bySystem[sys]; });

                kept.push({
                    // Never "error": missing terminology shouldn't make the bundle look invalid
                    severity: noise.some(function (i) { return i.severity === 'error'; }) ? 'warning' : 'information',
                    code: 'informational',
                    details: {
                        text: noise.length + ' terminology issues collapsed ' +
                            '(codes/code systems not available to the validator):\n' + lines.join('\n')
                    },
                    diagnostics: noise.slice(0, sampleCount)
                        .map(function (i) { return where(i) + ': ' + issueText(i); })
                        .join('\n')
                });
            }

            var result = angular.extend({}, outcome, { issue: kept });
            // Non-enumerable so JSON.stringify / angular.toJson still yield a valid OperationOutcome
            Object.defineProperty(result, 'suppressedIssues', { value: noise, enumerable: false });
            return result;
        },



    differenceBetweenResources : function (resource1, resource2) {

            function flatten(node, path, out) {
                if (Array.isArray(node)) {
                    node.forEach((item, i) => flatten(item, `${path}[${i}]`, out));
                } else if (node !== null && typeof node === "object") {
                    for (const [key, value] of Object.entries(node)) {
                        flatten(value, `${path}.${key}`, out);
                    }
                } else {
                    out[path] = node;
                }
                return out;
            }

            function buildHash(versions, root = "Resource") {
                const flat = versions.map(v => flatten(v, root, {}));
                const allPaths = new Set(flat.flatMap(f => Object.keys(f)));
                const hash = {};
                for (const p of [...allPaths].sort()) {
                    hash[p] = flat.map(f => (p in f ? f[p] : undefined));
                }
                return hash;
            }

            const root = resource1?.resourceType ?? resource2?.resourceType ?? "Resource";
            const hash = buildHash([resource1, resource2], root);
            console.log(hash)
            return hash

        },
        makeResourceDifferencesSummary : function(wfSummary) {
            //wfSummary is {step : [conversation: {messages : [bundle]}]}
            let hashResource = {}   //keyed on resource Id. contains array of step indexes where this resource appears

            let lastStep
            let stepInx = -1
            for (let step of wfSummary.steps) {
                stepInx ++
                let messages = step.conversation?.messages
                if (messages?.length > 0) {
                    let bundle = messages[messages.length -1].bundle
                    for (const entry of bundle?.entry || []) {
                        let resource = entry.resource

                        hashResource[resource.id] = hashResource[resource.id] || {resource : resource,steps:[]} || hashResource[resource.id]
                        hashResource[resource.id].steps.push({stepInx:stepInx,
                            stepDescription : step.description,
                            previousStepTitle : lastStep?.title,
                            stepTitle:step.title, resource:resource})
                    }
                }
                lastStep = step
            }

            console.log(hashResource)

            //const arr = Object.entries(hash).map(([path, values]) => ({ path, values }));

            let arResources = Object.values(hashResource)
            arResources.sort(function (a,b) {
                if (a?.resource?.resourceType > b?.resource?.resourceType) {
                    return 1
                } else {
                    return -1
                }

            })
            console.log(arResources)

            return {arResources : arResources,hashResource:hashResource}


        }
    }




/*

    async function build(messages) {
        const r = await fetch('ai/bundleBuilder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(messages)
        });

        if (!r.ok) throw new Error('Builder failed');

        const { text } = await r.json();
        return text;
    }

    return { build };

    */



    
})